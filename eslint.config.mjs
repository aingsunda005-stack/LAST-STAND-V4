import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'LastStand-CSharp/**/*', 'LastStand-Unity/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
