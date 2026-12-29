import resolve from '@rollup/plugin-node-resolve'
import terser from '@rollup/plugin-terser'

// One self-contained ES module, proj4 included
export default {
  input: 'src/plugin.js',
  output: {
    file: 'dist/plugin.js',
    format: 'es',
    inlineDynamicImports: true,
  },
  plugins: [resolve({exportConditions: ['browser']}), terser()],
}
