import { createInterface } from 'node:readline';

export const requerirEnv = (nombre: string): string => {
  const valor = process.env[nombre];
  if (!valor) {
    console.error(`Falta ${nombre} en plataforma/.env.local.`);
    process.exit(1);
  }
  return valor;
};

/** Lee una línea de la terminal sin mostrar lo que se escribe. */
export const leerOculto = (pregunta: string): Promise<string> =>
  new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const escribir = (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput;
    (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => {
      if (s.includes(pregunta)) escribir.call(rl, s);
    };
    rl.question(pregunta, (respuesta) => {
      rl.close();
      process.stdout.write('\n');
      resolve(respuesta);
    });
  });
