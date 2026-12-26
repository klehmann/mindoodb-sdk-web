// Vite's preparation of packages would leave the worker behind.
export default { optimizeDeps: { exclude: ['mindoodb-web'] }, worker: { format: 'es' }, esbuild: { jsx: 'automatic' } };
