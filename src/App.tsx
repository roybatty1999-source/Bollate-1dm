import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from './supabaseClient';
import { AlertTriangle, Calendar, MapPin, Plus, Trash2, Filter } from 'lucide-react';

interface Partita {
  id: string;
  squadra: string;
  data: string;
  orario: string;
  casa: boolean;
  palestra: string;
}

export function App() {
  const [listaPartite, setListaPartite] = useState<Partita[]>([]);
  const [caricamento, setCaricamento] = useState(true);

  const [squadra, setSquadra] = useState('');
  const [dataPartita, setDataPartita] = useState('');
  const [orarioPartita, setOrarioPartita] = useState('');
  const [casa, setCasa] = useState(true);
  const [palestra, setPalestra] = useState('');

  const [filtroMese, setFiltroMese] = useState('');
  const [filtroPalestra, setFiltroPalestra] = useState('');
  const [filtroSquadra, setFiltroSquadra] = useState('');

  const [avvisiConflitto, setAvvisiConflitto] = useState<string[]>([]);

  useEffect(() => {
    caricaPartite();
  }, []);

  async function caricaPartite() {
    setCaricamento(true);
    const { data: datiRicevuti, error } = await supabase
      .from('partite')
      .select('*')
      .order('data', { ascending: true })
      .order('orario', { ascending: true });

    if (!error && datiRicevuti) {
      setListaPartite(datiRicevuti);
    }
    setCaricamento(false);
  }

  function convertiInMinuti(oraTesto: string): number {
    const partiOra = oraTesto.split(':').map(Number);
    return partiOra[0] * 60 + partiOra[1];
  }

  useEffect(() => {
    if (!dataPartita) {
      setAvvisiConflitto([]);
      return;
    }

    const partiteStessoGiorno = listaPartite.filter((item) => item.data === dataPartita);
    const nuoviAvvisi: string[] = [];

    partiteStessoGiorno.forEach((esistente) => {
      const oraEsistente = esistente.orario.slice(0, 5);

      if (squadra && esistente.squadra.toLowerCase() === squadra.trim().toLowerCase()) {
        nuoviAvvisi.push(
          `CONCOMITANZA SQUADRA: "${esistente.squadra}" ha già una partita il ${dataPartita} alle ${oraEsistente}.`
        );
      }

      if (palestra && esistente.palestra.toLowerCase() === palestra.trim().toLowerCase()) {
        if (orarioPartita) {
          const minutiNuova = convertiInMinuti(orarioPartita);
          const minutiEsistente = convertiInMinuti(oraEsistente);
          const distanzaMinuti = Math.abs(minutiNuova - minutiEsistente);

          if (distanzaMinuti < 120) {
            nuoviAvvisi.push(
              `SOVRAPPOSIZIONE PALESTRA: "${esistente.squadra}" usa "${esistente.palestra}" alle ${oraEsistente} (meno di 2 ore di distanza).`
            );
          } else {
            nuoviAvvisi.push(
              `STESSO GIORNO E PALESTRA: "${esistente.palestra}" è già impegnata alle ${oraEsistente} (${esistente.squadra}).`
            );
          }
        } else {
          nuoviAvvisi.push(
            `STESSO GIORNO E PALESTRA: "${esistente.palestra}" ha già una partita alle ${oraEsistente} (${esistente.squadra}).`
          );
        }
      }
    });

    setAvvisiConflitto(nuoviAvvisi);
  }, [dataPartita, orarioPartita, palestra, squadra, listaPartite]);

  async function salvaPartita(evento: React.FormEvent) {
    evento.preventDefault();

    if (avvisiConflitto.length > 0) {
      const prosegui = window.confirm(
        `Attenzione, rilevate concomitanze:\n\n${avvisiConflitto.join('\n')}\n\nSalvare comunque la partita?`
      );
      if (!prosegui) return;
    }

    const { error } = await supabase.from('partite').insert([
      {
        squadra: squadra.trim(),
        data: dataPartita,
        orario: orarioPartita,
        casa,
        palestra: palestra.trim(),
      },
    ]);

    if (!error) {
      setSquadra('');
      setOrarioPartita('');
      caricaPartite();
    } else {
      alert('Errore durante il salvataggio: ' + error.message);
    }
  }

  async function eliminaPartita(idPartita: string) {
    if (!window.confirm('Vuoi eliminare questa partita?')) return;
    const { error } = await supabase.from('partite').delete().eq('id', idPartita);
    if (!error) caricaPartite();
  }

  const palestreDisponibili = useMemo(
    () => Array.from(new Set(listaPartite.map((item) => item.palestra))).sort(),
    [listaPartite]
  );

  const squadreDisponibili = useMemo(
    () => Array.from(new Set(listaPartite.map((item) => item.squadra))).sort(),
    [listaPartite]
  );

  const partiteFiltrate = useMemo(() => {
    return listaPartite.filter((item) => {
      const okMese = filtroMese ? item.data.startsWith(filtroMese) : true;
      const okPalestra = filtroPalestra ? item.palestra === filtroPalestra : true;
      const okSquadra = filtroSquadra ? item.squadra === filtroSquadra : true;
      return okMese && okPalestra && okSquadra;
    });
  }, [listaPartite, filtroMese, filtroPalestra, filtroSquadra]);

  return (
    <main className="max-w-6xl mx-auto p-6 space-y-8 text-slate-800 bg-slate-50 min-h-screen">
      <header className="border-b pb-4">
        <h1 className="text-3xl font-bold text-blue-900">Calendario Stagione Pallavolo</h1>
        <p className="text-slate-500">Gestione partite, palestre, filtri temporali e concomitanze</p>
      </header>

      <section className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Plus className="w-5 h-5 text-blue-600" /> Nuova Partita
        </h2>

        {avvisiConflitto.length > 0 && (
          <div className="mb-4 p-4 bg-amber-50 border-l-4 border-amber-500 rounded-r-lg">
            <div className="flex items-center gap-2 font-semibold text-amber-800 mb-1">
              <AlertTriangle className="w-5 h-5" /> Segnalazione concomitanze nello stesso giorno:
            </div>
            <ul className="list-disc list-inside text-sm text-amber-900 space-y-1">
              {avvisiConflitto.map((testoAvviso, indice) => (
                <li key={indice}>{testoAvviso}</li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={salvaPartita} className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Squadra *</label>
            <input
              type="text"
              required
              placeholder="es. Under 16 F"
              value={squadra}
              onChange={(e) => setSquadra(e.target.value)}
              list="elencoSquadre"
              className="w-full border rounded-lg p-2 text-sm"
            />
            <datalist id="elencoSquadre">
              {squadreDisponibili.map((nomeSquadra) => (
                <option key={nomeSquadra} value={nomeSquadra} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Data *</label>
            <input
              type="date"
              required
              value={dataPartita}
              onChange={(e) => setDataPartita(e.target.value)}
              className="w-full border rounded-lg p-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Orario *</label>
            <input
              type="time"
              required
              value={orarioPartita}
              onChange={(e) => setOrarioPartita(e.target.value)}
              className="w-full border rounded-lg p-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Casa / Trasferta *</label>
            <select
              value={casa ? 'casa' : 'trasferta'}
              onChange={(e) => setCasa(e.target.value === 'casa')}
              className="w-full border rounded-lg p-2 text-sm bg-white"
            >
              <option value="casa">Casa</option>
              <option value="trasferta">Trasferta</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Palestra *</label>
            <input
              type="text"
              required
              placeholder="es. PalaSport"
              value={palestra}
              onChange={(e) => setPalestra(e.target.value)}
              list="elencoPalestre"
              className="w-full border rounded-lg p-2 text-sm"
            />
            <datalist id="elencoPalestre">
              {palestreDisponibili.map((nomePalestra) => (
                <option key={nomePalestra} value={nomePalestra} />
              ))}
            </datalist>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg text-sm transition"
            >
              Salva Partita
            </button>
          </div>
        </form>
      </section>

      <section className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap gap-4 items-center">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Filter className="w-4 h-4" /> Filtra vista:
        </div>

        <div>
          <input
            type="month"
            value={filtroMese}
            onChange={(e) => setFiltroMese(e.target.value)}
            className="border rounded-lg p-1.5 text-sm bg-white"
            title="Filtra per mese (es. Dicembre)"
          />
        </div>

        <div>
          <select
            value={filtroPalestra}
            onChange={(e) => setFiltroPalestra(e.target.value)}
            className="border rounded-lg p-1.5 text-sm bg-white"
          >
            <option value="">Tutte le palestre</option>
            {palestreDisponibili.map((nomePalestra) => (
              <option key={nomePalestra} value={nomePalestra}>
                {nomePalestra}
              </option>
            ))}
          </select>
        </div>

        <div>
          <select
            value={filtroSquadra}
            onChange={(e) => setFiltroSquadra(e.target.value)}
            className="border rounded-lg p-1.5 text-sm bg-white"
          >
            <option value="">Tutte le squadre</option>
            {squadreDisponibili.map((nomeSquadra) => (
              <option key={nomeSquadra} value={nomeSquadra}>
                {nomeSquadra}
              </option>
            ))}
          </select>
        </div>

        {(filtroMese || filtroPalestra || filtroSquadra) && (
          <button
            onClick={() => {
              setFiltroMese('');
              setFiltroPalestra('');
              setFiltroSquadra('');
            }}
            className="text-xs text-blue-600 hover:underline"
          >
            Azzera filtri
          </button>
        )}
      </section>

      <section className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b text-xs uppercase text-slate-600">
                <th className="p-3">Data</th>
                <th className="p-3">Orario</th>
                <th className="p-3">Squadra</th>
                <th className="p-3">Casa / Trasferta</th>
                <th className="p-3">Palestra</th>
                <th className="p-3 text-right">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y text-sm">
              {caricamento ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-slate-500">
                    Caricamento calendario...
                  </td>
                </tr>
              ) : partiteFiltrate.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-slate-500">
                    Nessuna partita trovata per i filtri selezionati.
                  </td>
                </tr>
              ) : (
                partiteFiltrate.map((partita) => {
                  const haConcomitanzaPalestra = listaPartite.some(
                    (altraPartita) =>
                      altraPartita.id !== partita.id &&
                      altraPartita.data === partita.data &&
                      altraPartita.palestra.toLowerCase() === partita.palestra.toLowerCase()
                  );

                  return (
                    <tr key={partita.id} className="hover:bg-slate-50">
                      <td className="p-3 font-medium whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-slate-400" />
                          {new Date(partita.data).toLocaleDateString('it-IT', {
                            weekday: 'short',
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          })}
                        </div>
                      </td>
                      <td className="p-3 font-mono">{partita.orario.slice(0, 5)}</td>
                      <td className="p-3 font-semibold text-blue-950">{partita.squadra}</td>
                      <td className="p-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            partita.casa
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-purple-100 text-purple-800'
                          }`}
                        >
                          {partita.casa ? 'Casa' : 'Trasferta'}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-4 h-4 text-slate-400" />
                          <span>{partita.palestra}</span>
                          {haConcomitanzaPalestra && (
                            <span
                              title="Più partite in questa palestra nello stesso giorno"
                              className="text-amber-600"
                            >
                              <AlertTriangle className="w-4 h-4" />
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => eliminaPartita(partita.id)}
                          className="text-red-500 hover:text-red-700 p-1"
                          title="Elimina partita"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

export default App;
