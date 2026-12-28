import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'

// Used by scripts, packages and supabase. The apps have their own configs.
export default tseslint.config(js.configs.recommended, tseslint.configs.recommended, {
  languageOptions: { globals: globals.node },
})
