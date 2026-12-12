import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { expect, it } from 'vitest';

function validator() {
  const source = readFileSync('supabase/functions/nba-chain-validate/index.ts', 'utf8');
  const bundled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  let requestHandler!: (request: Request) => Promise<Response>;
  runInNewContext(bundled, {
    exports: {},
    Response,
    console,
    Deno: { env: { get: () => 'fixture' } },
    require: (id: string) => {
      if (id.includes('deno.land')) return { serve: (handler: typeof requestHandler) => { requestHandler = handler; } };
      if (id.includes('supabase-js')) return {
        createClient: () => ({
          from: () => ({
            select: () => ({
              ilike: (_column: string, filter: string) => ({
                limit: async () => ({
                  error: null,
                  data: filter === '%caruso%' ? [{
                    player_name: 'Alex Caruso', team: 'OKC', first_season: 2024, last_season: 2024,
                  }] : [],
                }),
              }),
            }),
          }),
        }),
      };
      throw new Error(`Unexpected fixture module: ${id}`);
    },
  });
  return async (previousPlayer: string, newPlayer: string) => {
    const response = await requestHandler(new Request('http://localhost/', {
      method: 'POST', body: JSON.stringify({ previousPlayer, newPlayer }),
    }));
    return response.json();
  };
}

it('takes the verified 2026 Thunder teammates in both directions beyond the historical archive', async () => {
  const validate = validator();
  expect(await validate('Alex Caruso', 'Nikola Topic')).toMatchObject({
    valid: true, fullName: 'Nikola Topić', connection: 'Oklahoma City Thunder (2026-27)',
  });
  expect(await validate('Nikola Topić', 'Alex Caruso')).toMatchObject({ valid: true, fullName: 'Alex Caruso' });
  expect(await validate('Alex Caruso', 'Other Topic')).toMatchObject({ valid: false });
  expect(await validate('Nikola Topic', 'Nikola Topić')).toMatchObject({ valid: false });
});
