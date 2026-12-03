import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabaseClient';

interface OpzioneEntita {
  id: string;
  name: string;
}

interface PartitaRecord {
  id: string;
  teamId?: string | null;
  squadra: string;
  data: string;
  orario: string;
  casa: boolean;
  palestraId?: string | null;
  palestra: string;
  createdAt?: string;
}

interface ConflittoRilevato {
  tipo: 'concomitanzaSquadra' | 'sovrapposizionePalestra';
  messaggio: string;
}

function normalizzaTesto(valore: string): string {
  return valore.trim().toLowerCase();
}

function formattaDataItaliana(dataIso: string): string {
  if (!dataIso) return '';
  const parti = dataIso.split('-');
  if (parti.length !== 3) return dataIso;
  return `${parti[2]}/${parti[1]}/${parti[0]}`;
}

function formattaOrario(orarioValore: string): string {
  if (!orarioValore) return '';
  return orarioValore.slice(0, 5);
}

function convertiOrarioInMinuti(orarioValore: string): number {
  const pulito = orarioValore.slice(0, 5);
  const parti = pulito.split(':');
  if (parti.length < 2) return 0;
  const ore = Number(parti[0]);
  const minuti = Number(parti[1]);
  if (Number.isNaN(ore) || Number.isNaN(minuti)) return 0;
  return ore * 60 + minuti;
}

export default function App() {
  const [listaSquadre, setListaSquadre] = useState<OpzioneEntita[]>([]);
  const [listaPalestre, setListaPalestre] = useState<OpzioneEntita[]>([]);
  const [partite, setPartite] = useState<PartitaRecord[]>([]);
  const [caricamento, setCaricamento] = useState<boolean>(true);
  const [salvataggioInCorso, setSalvataggioInCorso] = useState<boolean>(false);
  const [erroreMessaggio, setErroreMessaggio] = useState<string>('');
  const [avvisoSuccesso, setAvvisoSuccesso] = useState<string>('');

  // Inserimento rapido nuova palestra
  const [nuovaPalestraNome, setNuovaPalestraNome] = useState<string>('');
  const [aggiuntaPalestraInCorso, setAggiuntaPalestraInCorso] = useState<boolean>(false);

  // Stato del form Nuova Partita / Modifica Partita
  const [idInModifica, setIdInModifica] = useState<string | null>(null);
  const [teamIdSelezionato, setTeamIdSelezionato] = useState<string>('');
  const [dataPartita, setDataPartita] = useState<string>('');
  const [orarioPartita, setOrarioPartita] = useState<string>('');
  const [casaTrasferta, setCasaTrasferta] = useState<'Casa' | 'Trasferta'>('Casa');
  const [palestraIdSelezionata, setPalestraIdSelezionata] = useState<string>('');

  // Filtri vista
  const [filtroMese, setFiltroMese] = useState<string>('');
  const [filtroPalestra, setFiltroPalestra] = useState<string>('tutte');
  const [filtroSquadra, setFiltroSquadra] = useState<string>('tutte');

  async function caricaSquadre() {
    const { data, error } = await supabase
      .from('teams')
      .select('id, name')
      .order('name', { ascending: true });

    if (error) {
      setErroreMessaggio(`Errore caricamento squadre: ${error.message}`);
      return;
    }

    setListaSquadre(data ?? []);
  }

  async function caricaPalestre() {
    const { data, error } = await supabase
      .from('palestre')
      .select('id, name')
      .order('name', { ascending: true });

    if (error) {
      setErroreMessaggio(`Errore caricamento palestre: ${error.message}`);
      return;
    }

    setListaPalestre(data ?? []);
  }

  async function caricaPartite() {
    setCaricamento(true);
    setErroreMessaggio('');

    const { data, error } = await supabase
      .from('partite')
      .select('id, team_id, squadra, data, orario, casa, palestra_id, palestra, created_at')
      .order('data', { ascending: true })
      .order('orario', { ascending: true });

    if (error) {
      setErroreMessaggio(`Errore caricamento partite: ${error.message}`);
      setCaricamento(false);
      return;
    }

    const righeMappate: PartitaRecord[] = (data ?? []).map((riga) => ({
      id: String(riga.id),
      teamId: riga.team_id ? String(riga.team_id) : null,
      squadra: String(riga.squadra ?? ''),
      data: String(riga.data ?? ''),
      orario: String(riga.orario ?? ''),
      casa: Boolean(riga.casa),
      palestraId: riga.palestra_id ? String(riga.palestra_id) : null,
      palestra: String(riga.palestra ?? ''),
      createdAt: riga.created_at ? String(riga.created_at) : undefined,
    }));

    setPartite(righeMappate);
    setCaricamento(false);
  }

  useEffect(() => {
    void caricaSquadre();
    void caricaPalestre();
    void caricaPartite();
  }, []);

  async function gestisciAggiuntaPalestra(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErroreMessaggio('');
    setAvvisoSuccesso('');

    const nomePulito = nuovaPalestraNome.trim();
    if (!nomePulito) {
      setErroreMessaggio('Inserisci il nome della palestra.');
      return;
    }

    const duplicato = listaPalestre.some(
      (item) => normalizzaTesto(item.name) === normalizzaTesto(nomePulito)
    );
    if (duplicato) {
      setErroreMessaggio('Questa palestra è già presente nell’elenco.');
      return;
    }

    setAggiuntaPalestraInCorso(true);
    const { data, error } = await supabase
      .from('palestre')
      .insert([{ name: nomePulito }])
      .select('id, name')
      .single();
    setAggiuntaPalestraInCorso(false);

    if (error) {
      setErroreMessaggio(`Errore aggiunta palestra: ${error.message}`);
      return;
    }

    setNuovaPalestraNome('');
    setAvvisoSuccesso('Palestra aggiunta correttamente.');
    await caricaPalestre();
    if (data?.id) {
      setPalestraIdSelezionata(String(data.id));
    }
  }

  function reimpostaForm() {
    setIdInModifica(null);
    setTeamIdSelezionato('');
    setDataPartita('');
    setOrarioPartita('');
    setCasaTrasferta('Casa');
    setPalestraIdSelezionata('');
  }

  function avviaModificaPartita(partita: PartitaRecord) {
    setErroreMessaggio('');
    setAvvisoSuccesso('');
    setIdInModifica(partita.id);

    const matchSquadraPerId = partita.teamId
      ? listaSquadre.find((item) => item.id === partita.teamId)
      : undefined;
    const matchSquadraPerNome = listaSquadre.find(
      (item) => normalizzaTesto(item.name) === normalizzaTesto(partita.squadra)
    );

    const matchPalestraPerId = partita.palestraId
      ? listaPalestre.find((item) => item.id === partita.palestraId)
      : undefined;
    const matchPalestraPerNome = listaPalestre.find(
      (item) => normalizzaTesto(item.name) === normalizzaTesto(partita.palestra)
    );

    setTeamIdSelezionato(matchSquadraPerId?.id ?? matchSquadraPerNome?.id ?? '');
    setDataPartita(partita.data);
    setOrarioPartita(formattaOrario(partita.orario));
    setCasaTrasferta(partita.casa ? 'Casa' : 'Trasferta');
    setPalestraIdSelezionata(matchPalestraPerId?.id ?? matchPalestraPerNome?.id ?? '');
  }

  async function gestisciSalvataggioPartita(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErroreMessaggio('');
    setAvvisoSuccesso('');

    const squadraScelta = listaSquadre.find(
      (squadraItem) => squadraItem.id === teamIdSelezionato
    );
    const palestraScelta = listaPalestre.find(
      (palestraItem) => palestraItem.id === palestraIdSelezionata
    );

    if (!squadraScelta || !dataPartita || !orarioPartita || !palestraScelta) {
      setErroreMessaggio('Seleziona squadra e palestra e compila data e orario.');
      return;
    }

    setSalvataggioInCorso(true);

    const payloadPartita = {
      team_id: squadraScelta.id,
      squadra: squadraScelta.name,
      data: dataPartita,
      orario: orarioPartita,
      casa: casaTrasferta === 'Casa',
      palestra_id: palestraScelta.id,
      palestra: palestraScelta.name,
    };

    if (idInModifica) {
      const { error } = await supabase
        .from('partite')
        .update(payloadPartita)
        .eq('id', idInModifica);

      setSalvataggioInCorso(false);

      if (error) {
        setErroreMessaggio(`Errore aggiornamento partita: ${error.message}`);
        return;
      }

      setAvvisoSuccesso('Partita aggiornata correttamente.');
      reimpostaForm();
      await caricaPartite();
      return;
    }

    const { error } = await supabase.from('partite').insert([payloadPartita]);
    setSalvataggioInCorso(false);

    if (error) {
      setErroreMessaggio(`Errore salvataggio partita: ${error.message}`);
      return;
    }

    setAvvisoSuccesso('Nuova partita salvata correttamente.');
    reimpostaForm();
    await caricaPartite();
  }

  async function gestisciEliminazionePartita(idPartita: string) {
    setErroreMessaggio('');
    setAvvisoSuccesso('');

    const { error } = await supabase.from('partite').delete().eq('id', idPartita);

    if (error) {
      setErroreMessaggio(`Errore eliminazione partita: ${error.message}`);
      return;
    }

    if (idInModifica === idPartita) {
      reimpostaForm();
    }

    setAvvisoSuccesso('Partita eliminata.');
    await caricaPartite();
  }

  const conflittiPerPartita = useMemo(() => {
    const mappaConflitti = new Map<string, ConflittoRilevato[]>();
    const finestraMinuti = 150;

    for (let indiceA = 0; indiceA < partite.length; indiceA += 1) {
      const partitaA = partite[indiceA];
      const elencoA: ConflittoRilevato[] = [];
      const minutiA = convertiOrarioInMinuti(partitaA.orario);
      const nomeSquadraA = normalizzaTesto(partitaA.squadra);
      const nomePalestraA = normalizzaTesto(partitaA.palestra);

      for (let indiceB = 0; indiceB < partite.length; indiceB += 1) {
        if (indiceA === indiceB) continue;
        const partitaB = partite[indiceB];
        if (partitaA.data !== partitaB.data) continue;

        const minutiB = convertiOrarioInMinuti(partitaB.orario);
        const distanzaMinuti = Math.abs(minutiA - minutiB);
        const nomeSquadraB = normalizzaTesto(partitaB.squadra);
        const nomePalestraB = normalizzaTesto(partitaB.palestra);

        const stessaSquadra =
          (partitaA.teamId && partitaB.teamId && partitaA.teamId === partitaB.teamId) ||
          (nomeSquadraA !== '' && nomeSquadraA === nomeSquadraB);

        if (stessaSquadra) {
          elencoA.push({
            tipo: 'concomitanzaSquadra',
            messaggio: `Concomitanza squadra: ${partitaB.squadra} ha già una partita alle ${formattaOrario(partitaB.orario)}.`,
          });
        }

        const stessaPalestra =
          (partitaA.palestraId &&
            partitaB.palestraId &&
            partitaA.palestraId === partitaB.palestraId) ||
          (nomePalestraA !== '' && nomePalestraA === nomePalestraB);

        if (stessaPalestra && distanzaMinuti <= finestraMinuti) {
          elencoA.push({
            tipo: 'sovrapposizionePalestra',
            messaggio: `Sovrapposizione palestra: ${partitaB.palestra} occupata anche alle ${formattaOrario(partitaB.orario)} (${partitaB.squadra}).`,
          });
        }
      }

      if (elencoA.length > 0) {
        mappaConflitti.set(partitaA.id, elencoA);
      }
    }

    return mappaConflitti;
  }, [partite]);

  const opzioniPalestreFiltro = useMemo(() => {
    const mappaNomi = new Map<string, string>();

    listaPalestre.forEach((item) => {
      if (item.name.trim() !== '') {
        mappaNomi.set(normalizzaTesto(item.name), item.name.trim());
      }
    });

    partite.forEach((item) => {
      if (item.palestra.trim() !== '') {
        const chiave = normalizzaTesto(item.palestra);
        if (!mappaNomi.has(chiave)) {
          mappaNomi.set(chiave, item.palestra.trim());
        }
      }
    });

    return Array.from(mappaNomi.values()).sort((a, b) => a.localeCompare(b, 'it'));
  }, [listaPalestre, partite]);

  const partiteFiltrate = useMemo(() => {
    return partite.filter((item) => {
      if (filtroMese && !item.data.startsWith(filtroMese)) {
        return false;
      }
      if (
        filtroPalestra !== 'tutte' &&
        normalizzaTesto(item.palestra) !== normalizzaTesto(filtroPalestra)
      ) {
        return false;
      }
      if (filtroSquadra !== 'tutte') {
        const corrispondeId = item.teamId === filtroSquadra;
        const squadraFiltroObj = listaSquadre.find((sq) => sq.id === filtroSquadra);
        const corrispondeNome =
          squadraFiltroObj &&
          normalizzaTesto(item.squadra) === normalizzaTesto(squadraFiltroObj.name);
        if (!corrispondeId && !corrispondeNome) {
          return false;
        }
      }
      return true;
    });
  }, [partite, filtroMese, filtroPalestra, filtroSquadra, listaSquadre]);

  const totaleConflitti = useMemo(() => {
    let conteggio = 0;
    conflittiPerPartita.forEach((lista) => {
      conteggio += lista.length;
    });
    return conteggio;
  }, [conflittiPerPartita]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-6xl px-4 py-8">
        {/* Intestazione */}
        <header className="mb-8 border-b border-slate-200 pb-4">
          <h1 className="text-3xl font-bold tracking-tight text-blue-700">
            Calendario Bollate 2026/27
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Gestione partite, palestre, filtri temporali e concomitanze
          </p>
        </header>

        {/* Messaggi di stato / errore */}
        {erroreMessaggio && (
          <div className="mb-6 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
            {erroreMessaggio}
          </div>
        )}

        {avvisoSuccesso && (
          <div className="mb-6 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {avvisoSuccesso}
          </div>
        )}

        {totaleConflitti > 0 && (
          <div className="mb-6 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Attenzione: rilevate <strong>{totaleConflitti}</strong> segnalazioni di
            concomitanza o sovrapposizione palestra nelle partite in calendario.
          </div>
        )}

        {/* Form Nuova / Modifica Partita */}
        <section className="mb-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-800">
              {idInModifica ? '+ Modifica Partita' : '+ Nuova Partita'}
            </h2>
            {idInModifica && (
              <button
                type="button"
                onClick={reimpostaForm}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Annulla modifica
              </button>
            )}
          </div>

          <form
            onSubmit={gestisciSalvataggioPartita}
            className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end"
          >
            {/* Menu a tendina Squadra collegato alla tabella teams */}
            <div className="md:col-span-2">
              <label
                htmlFor="selectSquadra"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Squadra *
              </label>
              <select
                id="selectSquadra"
                required
                value={teamIdSelezionato}
                onChange={(evento) => setTeamIdSelezionato(evento.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="">Seleziona squadra</option>
                {listaSquadre.map((squadraItem) => (
                  <option key={squadraItem.id} value={squadraItem.id}>
                    {squadraItem.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="inputData"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Data *
              </label>
              <input
                id="inputData"
                type="date"
                required
                value={dataPartita}
                onChange={(evento) => setDataPartita(evento.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="inputOrario"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Orario *
              </label>
              <input
                id="inputOrario"
                type="time"
                required
                value={orarioPartita}
                onChange={(evento) => setOrarioPartita(evento.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="selectCasaTrasferta"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Casa / Trasferta *
              </label>
              <select
                id="selectCasaTrasferta"
                value={casaTrasferta}
                onChange={(evento) =>
                  setCasaTrasferta(
                    evento.target.value === 'Trasferta' ? 'Trasferta' : 'Casa'
                  )
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="Casa">Casa</option>
                <option value="Trasferta">Trasferta</option>
              </select>
            </div>

            {/* Menu a tendina Palestra collegato alla tabella palestre */}
            <div className="md:col-span-2">
              <label
                htmlFor="selectPalestra"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Palestra *
              </label>
              <select
                id="selectPalestra"
                required
                value={palestraIdSelezionata}
                onChange={(evento) => setPalestraIdSelezionata(evento.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="">Seleziona palestra</option>
                {listaPalestre.map((palestraItem) => (
                  <option key={palestraItem.id} value={palestraItem.id}>
                    {palestraItem.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={salvataggioInCorso}
                className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {salvataggioInCorso
                  ? 'Salvataggio...'
                  : idInModifica
                  ? 'Aggiorna'
                  : 'Salva Partita'}
              </button>
            </div>
          </form>

          {/* Aggiunta rapida nuova palestra */}
          <form
            onSubmit={gestisciAggiuntaPalestra}
            className="mt-5 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4"
          >
            <div className="min-w-[220px] flex-1 sm:max-w-xs">
              <label
                htmlFor="inputNuovaPalestra"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Aggiungi nuova palestra
              </label>
              <input
                id="inputNuovaPalestra"
                type="text"
                placeholder="es. PalaBollate"
                value={nuovaPalestraNome}
                onChange={(evento) => setNuovaPalestraNome(evento.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={aggiuntaPalestraInCorso}
              className="rounded-lg border border-slate-300 bg-slate-100 px-3.5 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-200 disabled:opacity-60"
            >
              {aggiuntaPalestraInCorso ? 'Aggiunta...' : '+ Aggiungi Palestra'}
            </button>
          </form>
        </section>

        {/* Barra Filtri */}
        <section className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <span className="text-sm font-medium text-slate-700">Filtra vista:</span>

          <input
            type="month"
            aria-label="Filtra per mese"
            value={filtroMese}
            onChange={(evento) => setFiltroMese(evento.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />

          <select
            aria-label="Filtra per palestra"
            value={filtroPalestra}
            onChange={(evento) => setFiltroPalestra(evento.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            <option value="tutte">Tutte le palestre</option>
            {opzioniPalestreFiltro.map((palestraItem) => (
              <option key={palestraItem} value={palestraItem}>
                {palestraItem}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtra per squadra"
            value={filtroSquadra}
            onChange={(evento) => setFiltroSquadra(evento.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            <option value="tutte">Tutte le squadre</option>
            {listaSquadre.map((squadraItem) => (
              <option key={squadraItem.id} value={squadraItem.id}>
                {squadraItem.name}
              </option>
            ))}
          </select>

          {(filtroMese || filtroPalestra !== 'tutte' || filtroSquadra !== 'tutte') && (
            <button
              type="button"
              onClick={() => {
                setFiltroMese('');
                setFiltroPalestra('tutte');
                setFiltroSquadra('tutte');
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              Azzera filtri
            </button>
          )}
        </section>

        {/* Tabella Partite */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Orario</th>
                  <th className="px-4 py-3">Squadra</th>
                  <th className="px-4 py-3">Casa / Trasferta</th>
                  <th className="px-4 py-3">Palestra</th>
                  <th className="px-4 py-3 text-right">Azioni</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {caricamento ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Caricamento partite in corso...
                    </td>
                  </tr>
                ) : partiteFiltrate.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Nessuna partita trovata per i filtri selezionati.
                    </td>
                  </tr>
                ) : (
                  partiteFiltrate.map((partita) => {
                    const conflittiPartita = conflittiPerPartita.get(partita.id) ?? [];
                    const haConflitto = conflittiPartita.length > 0;

                    return (
                      <tr
                        key={partita.id}
                        className={haConflitto ? 'bg-amber-50/70' : 'hover:bg-slate-50'}
                      >
                        <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-800">
                          {formattaDataItaliana(partita.data)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {formattaOrario(partita.orario)}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          <div>{partita.squadra}</div>
                          {haConflitto && (
                            <div className="mt-1 space-y-1">
                              {conflittiPartita.map((conflittoItem, idx) => (
                                <p
                                  key={`${partita.id}-${idx}`}
                                  className="text-xs font-normal text-amber-800"
                                >
                                  {conflittoItem.messaggio}
                                </p>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              partita.casa
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {partita.casa ? 'Casa' : 'Trasferta'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{partita.palestra}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex gap-2">
                            <button
                              type="button"
                              onClick={() => avviaModificaPartita(partita)}
                              className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              Modifica
                            </button>
                            <button
                              type="button"
                              onClick={() => void gestisciEliminazionePartita(partita.id)}
                              className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                            >
                              Elimina
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
