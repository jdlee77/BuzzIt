import js from '@eslint/js'
import pluginVue from 'eslint-plugin-vue'
import stylistic from '@stylistic/eslint-plugin'
import globals from 'globals'

export default [
	{
		name: 'app/files-to-ignore',
		ignores: ['**/dist/**', '**/dist-ssr/**', 'static/**', 'public/**', '_resources/**', 'ecosystem*.config.cjs']
	},
	js.configs.recommended,
	...pluginVue.configs['flat/essential'],
	{
		files: ['**/*.{js,mjs,vue}'],
		languageOptions: {
			globals: {
				...globals.browser,
				app_version: 'readonly',
				QRCode: 'readonly'
			},
			ecmaVersion: 'latest'
		},
		rules: {
			'no-prototype-builtins': 'off',
			'@stylistic/indent': ['error', 'tab', { SwitchCase: 0 }],
			'no-tabs': 'off',
			'no-console': process.env.NODE_ENV === 'production' ? 'error' : 'off',
			'no-debugger': process.env.NODE_ENV === 'production' ? 'error' : 'off'
		}
	},
	{
		plugins: {
			'@stylistic': stylistic
		},
		rules: {
			'@stylistic/space-before-function-paren': ['error', 'always'],
			'@stylistic/comma-dangle': ['error', 'never'],
			'@stylistic/quotes': ['error', 'single', { avoidEscape: false }]
		}
	},
	{
		files: ['*.config.{js,mjs,cjs}', 'tests/**/*.{cjs,mjs}'],
		languageOptions: {
			globals: {
				...globals.node
			}
		}
	},
	{
		// Browser tests run some code inside the pages.
		files: ['tests/e2e/**/*.cjs'],
		languageOptions: {
			globals: {
				...globals.node,
				...globals.browser
			}
		}
	}
]
