/** Comprime una foto de la cámara a 640 px de ancho, JPEG 0.6, en base64 sin prefijo. */
export const comprimirFoto = (archivo: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      const ancho = Math.min(640, img.naturalWidth);
      const alto = Math.round((img.naturalHeight / img.naturalWidth) * ancho);
      const lienzo = document.createElement('canvas');
      lienzo.width = ancho;
      lienzo.height = alto;
      lienzo.getContext('2d')?.drawImage(img, 0, 0, ancho, alto);
      URL.revokeObjectURL(url);
      resolve(lienzo.toDataURL('image/jpeg', 0.6).split(',')[1] ?? '');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo leer la foto'));
    };
    img.src = url;
  });
