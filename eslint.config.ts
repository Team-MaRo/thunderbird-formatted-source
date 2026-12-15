import {iwfWebStandardTs} from '@iwf-web/eslint-coding-standard';

export default iwfWebStandardTs(
  {ignores: ['dist/**', 'src/components/ui/**']},
  {
    languageOptions: {
      parserOptions: {
        // tsconfig.json includes every TypeScript file already.
        projectService: {allowDefaultProject: []},
      },
    },
  },
);
