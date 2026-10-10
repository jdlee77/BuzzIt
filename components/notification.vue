<template>
	<div id="notification" aria-live="polite" />
</template>

<script>
export default {
	name: 'DigibuzzerNotification',
	props: {
		notification: String
	},
	created () {
		this.chronos = new Map()
	},
	beforeUnmount () {
		this.chronos.forEach((chrono) => clearTimeout(chrono))
		this.chronos.clear()
		const container = document.querySelector('#notification')
		if (container) container.innerHTML = ''
	},
	watch: {
		notification (notification) {
			if (notification === '') return
			const conteneur = document.querySelector('#notification')
			conteneur?.querySelectorAll('.notification').forEach((notificationPrecedente) => {
				if (notificationPrecedente.textContent === notification && this.chronos.has(notificationPrecedente)) {
					clearTimeout(this.chronos.get(notificationPrecedente))
					this.chronos.delete(notificationPrecedente)
					notificationPrecedente.remove()
				}
			})
			const element = document.createElement('div')
			element.textContent = notification
			element.classList.add('notification')
			conteneur?.appendChild(element)
			const demarrer = () => {
				clearTimeout(this.chronos.get(element))
				this.chronos.set(element, setTimeout(() => {
					this.chronos.delete(element)
					element.remove()
				}, 5000))
			}
			element.addEventListener('pointerenter', (event) => {
				if (event.pointerType === 'mouse') clearTimeout(this.chronos.get(element))
			})
			element.addEventListener('pointerleave', (event) => {
				if (event.pointerType === 'mouse') demarrer()
			})
			demarrer()
			this.$emit('fermer')
		}
	}
}
</script>
