'use strict';
/* Collega la pagina al telefono: voce, salvataggio, file ricevuti, tasto indietro. */
if (window.Telefono) {
  const T = window.Telefono;
  const def = (k, v) => { try { Object.defineProperty(window, k, { value: v, configurable: true, writable: true }); } catch { window[k] = v; } };

  // voce: il componente web di Android non ce l'ha, si usa quella del telefono
  let n = 0; const vivi = new Map();
  def('SpeechSynthesisUtterance', class { constructor(t) { this.text = t; this.rate = 1; } });
  const voce = {
    onvoiceschanged: null,
    getVoices() { try { return JSON.parse(T.voci()); } catch { return []; } },
    speak(u) { if (!u.text.trim()) return; const id = String(++n); vivi.set(id, u); T.parla(id, u.text, u.voice?.voiceURI || '', u.lang || 'it-IT', u.rate || 1); },
    cancel() { vivi.clear(); T.zitto(); }
  };
  def('speechSynthesis', voce);
  window.__voce = (id, che) => { if (che === 'pronta') return voce.onvoiceschanged?.(); const u = vivi.get(id); if (!u) return; if (che === 'inizio') return u.onstart?.(); vivi.delete(id); if (che === 'fine') u.onend?.(); else u.onerror?.({ error: 'synthesis-failed' }); };

  // salvataggio: il file passa a pezzi e il telefono chiede dove metterlo
  let esito = null;
  window.__salvato = r => { esito?.(r); esito = null; };
  window.lettoreSalva = async (nome, blob) => {
    if (esito) throw new Error('C’è già un salvataggio in corso.');
    if (!T.inizia()) throw new Error('Non c’è spazio per preparare il file.');
    for (let i = 0; i < blob.size; i += 393216) {
      const s = await new Promise((ok, ko) => { const f = new FileReader(); f.onload = () => ok(f.result.slice(f.result.indexOf(',') + 1)); f.onerror = () => ko(new Error('Non riesco a preparare il file.')); f.readAsDataURL(blob.slice(i, i + 393216)); });
      if (!T.pezzo(s)) throw new Error('Non c’è spazio per preparare il file.');
    }
    const r = await new Promise(ok => { esito = ok; T.salva(nome); });
    if (r === 'errore') throw new Error('Salvataggio non riuscito: prova in un’altra cartella.');
    return r === 'ok';
  };

  // file arrivati da «Apri con» o «Condividi»
  def('launchQueue', { setConsumer(f) {
    window.__ricevi = () => { const l = JSON.parse(T.ricevuti()); if (l.length) f({ files: l.map(x => ({ getFile: async () => { const r = await fetch(x.u); if (!r.ok) throw new Error('file'); return new File([await r.blob()], x.n); } })) }); };
    window.__ricevi();
  } });

  // tasto indietro: chiude quello che è aperto, poi torna alla libreria
  window.__indietro = () => {
    const g = id => document.getElementById(id);
    if (g('dlg').open) g('dlg').close(''); else if (!g('pg').hidden) g('pgX').click(); else if (!g('side').hidden && !g('read').hidden) g('bPanel').click(); else if (!g('read').hidden) g('back').click(); else return false;
    return true;
  };
}
