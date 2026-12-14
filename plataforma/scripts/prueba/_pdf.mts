import { writeFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const { data: l } = await db.from('llamados_atencion').select('documento_path').eq('id', process.argv[2]).single();
const { data } = await db.storage.from('documentos').download(l!.documento_path!);
writeFileSync(process.argv[3], Buffer.from(await data!.arrayBuffer()));
console.log(l!.documento_path);
