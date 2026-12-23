// Música de entrenamiento. El archivo trae medio segundo de margen a cada lado para repetir sin cortes.
const ARCHIVO = 'medios/musica.m4a';
const MARGEN = 0.5;
export const CICLO = 32 * 4 * 60 / 120;
const VOLUMEN = 0.45;

let pista = null;     // audio ya decodificado
let fuente = null;    // lo que está sonando
let volumen = null;
let deseada = false;

/** Empieza la música si no estaba sonando. Lanza un error si no se puede cargar. */
export async function sonarMusica(audio) {
  deseada = true;
  if (fuente) return;
  if (!pista) {
    const r = await fetch(ARCHIVO);
    if (!r.ok) throw new Error(`Música: ${r.status}`);
    pista = await audio.decodeAudioData(await r.arrayBuffer());
  }
  if (!deseada || fuente) return;   // la apagaron, o ya arrancó, mientras cargaba
  volumen = audio.createGain();
  volumen.gain.setValueAtTime(0.0001, audio.currentTime);
  volumen.gain.exponentialRampToValueAtTime(VOLUMEN, audio.currentTime + 0.8);
  fuente = audio.createBufferSource();
  Object.assign(fuente, { buffer: pista, loop: true, loopStart: MARGEN, loopEnd: MARGEN + CICLO });
  fuente.connect(volumen).connect(audio.destination);
  fuente.start(0, MARGEN);
}

export function pararMusica() {
  deseada = false;
  fuente?.stop();
  fuente = null;
}

/** Baja la música un momento para que se oiga un aviso. */
export function atenuar(audio, segundos) {
  if (!fuente) return;
  const t = audio.currentTime;
  volumen.gain.cancelScheduledValues(t);
  volumen.gain.setValueAtTime(VOLUMEN * 0.15, t);
  volumen.gain.setValueAtTime(VOLUMEN * 0.15, t + segundos);
  volumen.gain.linearRampToValueAtTime(VOLUMEN, t + segundos + 0.6);
}

export const suena = () => Boolean(fuente);
