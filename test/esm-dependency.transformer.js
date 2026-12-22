const ts = require('typescript');

// Compiles ESM-only dependencies (oidc-provider) to CommonJS for Jest.
// ts-jest cannot do this: it shares one tsconfig between all transforms, and the app
// code needs esModuleInterop off while these packages need it on.
module.exports = {
  process(source, fileName) {
    const { outputText } = ts.transpileModule(source, {
      fileName,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        allowJs: true,
        esModuleInterop: true,
      },
    });
    return { code: outputText };
  },
};
