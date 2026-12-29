// One self-contained ES module
export default {
  input: 'src/plugin.js',
  output: {
    file: 'dist/plugin.js',
    format: 'es',
    inlineDynamicImports: true,
  },
}
