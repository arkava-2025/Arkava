import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';

const MIGRACIONES = path.join(import.meta.dirname, '..', '..', 'supabase', 'migrations');

/**
 * Base de datos nueva en memoria con las migraciones aplicadas. Crea antes los
 * roles que Supabase trae de fábrica, para poder probar los permisos tal como
 * quedan en la nube.
 */
export const crearBdPrueba = async (): Promise<PGlite> => {
  const db = await PGlite.create({ extensions: { btree_gist } });
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
  `);
  const archivos = (await readdir(MIGRACIONES)).filter((f) => f.endsWith('.sql')).sort();
  for (const archivo of archivos) {
    await db.exec(await readFile(path.join(MIGRACIONES, archivo), 'utf8'));
  }
  return db;
};
