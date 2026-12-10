import { SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { firmarSesion, verificarSesion } from './sesion-token';

const SECRETO = 'x'.repeat(40);

describe('sesion-token', () => {
  it('firma y verifica ida y vuelta', async () => {
    const token = await firmarSesion({ sub: 'abc', portal: 'admin', v: 3 }, SECRETO);
    expect(await verificarSesion(token, 'admin', SECRETO)).toEqual({ sub: 'abc', portal: 'admin', v: 3 });
  });

  it('un token de somos no sirve en admin', async () => {
    const token = await firmarSesion({ sub: 'abc', portal: 'somos', v: 1 }, SECRETO);
    expect(await verificarSesion(token, 'admin', SECRETO)).toBeNull();
  });

  it('un token firmado con otro secreto se rechaza', async () => {
    const token = await firmarSesion({ sub: 'abc', portal: 'admin', v: 1 }, 'y'.repeat(40));
    expect(await verificarSesion(token, 'admin', SECRETO)).toBeNull();
  });

  it('un token expirado se rechaza', async () => {
    const token = await new SignJWT({ portal: 'admin', v: 1 })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('abc')
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(new TextEncoder().encode(SECRETO));
    expect(await verificarSesion(token, 'admin', SECRETO)).toBeNull();
  });

  it('sin token devuelve null', async () => {
    expect(await verificarSesion(undefined, 'admin', SECRETO)).toBeNull();
  });
});
