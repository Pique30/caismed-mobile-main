export const pad = (n) => String(n).padStart(2, '0');
export const isoLocal = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hojeISO = () => isoLocal();
export const parseISO = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDias = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return isoLocal(d); };
export const agoraMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
export const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const fmtData = (iso) => (iso ? iso.split('-').reverse().join('/') : '—');
export const diaSemana = (iso) => DIAS[parseISO(iso).getDay()];
export const rotuloDia = (iso) => {
  if (iso === hojeISO()) return 'Hoje';
  if (iso === addDias(hojeISO(), 1)) return 'Amanhã';
  return `${diaSemana(iso).slice(0, 3)}, ${fmtData(iso).slice(0, 5)}`;
};
export const horasAte = (iso, hora) => (new Date(`${iso}T${hora}:00`) - new Date()) / 36e5;
export const soDigitos = (s) => String(s || '').replace(/\D/g, '');
export const maskCPF = (v) => {
  const d = soDigitos(v).slice(0, 11);
  if (d.length > 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  if (d.length > 6) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  if (d.length > 3) return `${d.slice(0, 3)}.${d.slice(3)}`;
  return d;
};
export const maskTel = (v) => {
  const d = soDigitos(v).slice(0, 11);
  if (d.length > 7) return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
  if (d.length > 2) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return d;
};
export const maskData = (v) => {
  const d = soDigitos(v).slice(0, 8);
  if (d.length > 4) return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
  if (d.length > 2) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return d;
};
export const dataBRparaISO = (br) => { const [d, m, y] = br.split('/'); return y && m && d && y.length === 4 ? `${y}-${m}-${d}` : ''; };
export function cpfValido(cpf) {
  const c = soDigitos(cpf);
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === +c[9] && dv(10) === +c[10];
}
export const emailValido = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e || '');
export const dataValida = (iso) => { if (!iso) return false; const d = parseISO(iso); return !isNaN(d) && isoLocal(d) === iso && iso <= hojeISO(); };
export const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const iniciais = (n) => String(n || '?').replace(/^(Dr\.|Dra\.)\s*/, '').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
