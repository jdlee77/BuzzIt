<template>
	<div>
		<Transition name="fondu">
			<div id="conteneur-chargement" v-if="chargement">
				<div id="chargement">
					<span class="lecteur-ecran">{{ $t('chargementEnCours') }}</span>
					<div class="spinner" aria-hidden="true">
						<div />
						<div />
						<div />
						<div />
						<div />
						<div />
						<div />
						<div />
						<div />
						<div />
						<div />
						<div />
					</div>
				</div>
			</div>
		</Transition>
		<div class="lecteur-ecran" aria-live="polite">{{ annonce }}</div>
	</div>
</template>

<script>
export default {
	name: 'DigibuzzerChargementPage',
	props: {
		chargement: {
			type: Boolean,
			default: false
		}
	},
	data () {
		return {
			annonce: '',
			chronoAnnonce: ''
		}
	},
	watch: {
		chargement (valeur) {
			this.annoncer(valeur)
		}
	},
	mounted () {
		this.annoncer(this.chargement)
	},
	beforeUnmount () {
		clearTimeout(this.chronoAnnonce)
	},
	methods: {
		annoncer (valeur) {
			clearTimeout(this.chronoAnnonce)
			this.annonce = ''
			if (valeur) {
				this.chronoAnnonce = setTimeout(() => {
					this.annonce = this.$t('chargementEnCours')
				}, 150)
			}
		}
	}
}
</script>

<style scoped>
#conteneur-chargement {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	width: 100%;
	height: 100%;
	z-index: 100000;
	background: rgba(255, 255, 255, 0.75);
}

#chargement {
	display: flex;
	justify-content: center;
	align-items: center;
	width: 100%;
	height: 100%;
}
</style>
