<template>
	<div id="conteneur-message" class="conteneur-modale">
		<div id="message" class="modale" role="alertdialog" aria-modal="true" aria-labelledby="texte-message">
			<div class="conteneur">
				<div class="contenu">
					<div id="texte-message" class="message" v-html="message" />
					<div class="actions">
						<button type="button" class="bouton" @click="$emit('fermer')">{{ $t('fermer') }}</button>
					</div>
				</div>
			</div>
		</div>
	</div>
</template>

<script>
export default {
	name: 'DigibuzzerMessage',
	props: {
		message: String
	},
	mounted () {
		if (this.message !== '') {
			this.$emit('elementPrecedent', document.activeElement || document.body)
			this.$nextTick(() => {
				document.querySelector('#message .bouton')?.focus()
			})
		}
	}
}
</script>
