/** Cámara frontal de la tablet: la foto es la evidencia de cada marcación. */

export const abrirCamara = async (video: HTMLVideoElement): Promise<MediaStream> => {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
    audio: false,
  });
  video.srcObject = stream;
  await video.play();
  return stream;
};

export const cerrarCamara = (stream: MediaStream | null) => stream?.getTracks().forEach((t) => t.stop());

/** Foto de 320 px de ancho, JPEG calidad 0.6 (~20–40 KB), en base64 sin el prefijo data:. */
export const tomarFoto = (video: HTMLVideoElement): string => {
  const ancho = 320;
  const alto = Math.round((video.videoHeight / video.videoWidth) * ancho) || 240;
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const ctx = lienzo.getContext('2d');
  if (!ctx) throw new Error('Sin canvas');
  ctx.drawImage(video, 0, 0, ancho, alto);
  return lienzo.toDataURL('image/jpeg', 0.6).split(',')[1] ?? '';
};
