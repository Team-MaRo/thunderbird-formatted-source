import type {Plugin} from 'vite';
import {CORE_SCHEMA, load} from 'js-yaml';

/** Imports `.yml` files as modules whose default export is the parsed document. */
export function yaml(): Plugin {
  return {
    name: 'yaml',
    transform(code, id) {
      if (!id.endsWith('.yml')) {
        return null;
      }
      return {code: `export default ${JSON.stringify(load(code, {schema: CORE_SCHEMA}))};`, map: {mappings: ''}};
    },
  };
}
