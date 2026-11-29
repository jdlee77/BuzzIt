import vue from '@vitejs/plugin-vue'
import { fileURLToPath } from 'url'
import { dirname } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))

export default {
	// Relative asset paths, so the same build works at a GitHub Pages project URL
	// (https://<user>.github.io/<repo>/) or at a custom domain root.
	base: './',
	plugins: [vue()],
	resolve: {
		alias: {
			'#root': __dirname
		}
	},
	define: {
		'app_version': JSON.stringify(process.env.npm_package_version)
	},
	server: {
		port: 3000,
		strictPort: true
	},
	preview: {
		port: 3000,
		strictPort: true
	},
	build: {
		target: ['es2020'],
		modulePreload: {
			polyfill: false
		}
	}
}
