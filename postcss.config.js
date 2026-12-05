import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

const legacyRgbPlugin = {
  postcssPlugin: 'legacy-rgb-comma',
  Declaration(decl) {
    if (decl.value && decl.value.includes('rgb(')) {
      decl.value = decl.value
        .replace(/rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\/\s*([^)]+)\)/g, 'rgba($1, $2, $3, $4)')
        .replace(/rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\)/g, 'rgb($1, $2, $3)');
    }
  },
};

export default {
  plugins: [tailwindcss(), autoprefixer(), legacyRgbPlugin],
};
