import { defineConfig } from '@hey-api/openapi-ts';

export default defineConfig({
  input: 'openapi.json',
  output: { path: 'src/generated', module: { extension: '.js' } },
  plugins: [
    '@hey-api/client-fetch',
    '@hey-api/sdk',
    '@hey-api/typescript',
    /**
     * Query options only. The dashboard writes its own mutations, because each one has its own
     * copy to show and its own invalidation, and a generated wrapper would hide both.
     */
    { name: '@tanstack/react-query', queryOptions: true, mutationOptions: false },
  ],
});
