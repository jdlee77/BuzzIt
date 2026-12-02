<template>
	<aside id="nerd-view" :class="animateur ? 'cote' : 'dessous'" :aria-label="$t('nerdView')">
		<section class="bloc">
			<h2>{{ $t('cetAppareil') }}</h2>
			<dl class="horloges">
				<div>
					<dt>{{ $t('horlogePartagee') }}</dt>
					<dd class="horloge">{{ formaterHeure(instantPartage) }}</dd>
				</div>
				<div>
					<dt>{{ $t('horlogeAppareil') }}</dt>
					<dd class="horloge discret">{{ formaterHeure(instantAppareil) }}</dd>
				</div>
			</dl>
			<dl class="chiffres">
				<div>
					<dt>{{ $t('decalage') }}</dt>
					<dd>{{ meilleur ? signe(meilleur.decalage) + ' ms' : '–' }}</dd>
				</div>
				<div>
					<dt>{{ $t('meilleurAllerRetour') }}</dt>
					<dd>{{ meilleur ? Math.round(meilleur.allerRetour) + ' ms' : '–' }}</dd>
				</div>
				<div>
					<dt>{{ $t('erreurHorloge') }}</dt>
					<dd :class="{ alerte: instableIci }">±{{ horloge.incertitude }} ms</dd>
				</div>
				<div>
					<dt>{{ $t('derniereSynchro') }}</dt>
					<dd>{{ dernier ? $t('ilYa', { s: depuisSynchro }) : '–' }}</dd>
				</div>
			</dl>
			<figure class="graphique" v-if="historique.length > 1">
				<figcaption>{{ $t('mesuresHorloge') }}</figcaption>
				<svg :viewBox="'0 0 ' + G.l + ' ' + G.h" role="img" :aria-label="$t('mesuresHorloge')">
					<line class="axe" :x1="G.g" :x2="G.l" :y1="yHorloge(0)" :y2="yHorloge(0)" />
					<text class="graduation" :x="G.g - 4" :y="yHorloge(echelleHorloge) + 4" text-anchor="end">+{{ echelleHorloge }}</text>
					<text class="graduation" :x="G.g - 4" :y="yHorloge(0) + 4" text-anchor="end">0</text>
					<text class="graduation" :x="G.g - 4" :y="yHorloge(-echelleHorloge) + 4" text-anchor="end">−{{ echelleHorloge }}</text>
					<g v-for="(e, i) in historique" :key="'mesure_' + i">
						<line class="barre-erreur" :x1="xHorloge(i)" :x2="xHorloge(i)" :y1="yHorloge(e.decalage - reference + e.incertitude)" :y2="yHorloge(e.decalage - reference - e.incertitude)" />
						<circle class="point-mesure" :cx="xHorloge(i)" :cy="yHorloge(e.decalage - reference)" r="3">
							<title>{{ $t('decalage') }} {{ signe(e.decalage - reference) }} ms · ±{{ Math.round(e.incertitude) }} ms</title>
						</circle>
						<rect class="cible" :x="xHorloge(i) - 6" :y="0" width="12" :height="G.h">
							<title>{{ $t('decalage') }} {{ signe(e.decalage - reference) }} ms · ±{{ Math.round(e.incertitude) }} ms</title>
						</rect>
					</g>
					<polyline class="retenu" :points="historique.map((e, i) => xHorloge(i) + ',' + yHorloge(e.retenu - reference)).join(' ')" />
				</svg>
				<p class="legende-graphique">{{ $t('legendeGraphique') }}</p>
			</figure>
		</section>

		<section class="bloc">
			<h2>{{ $t('laSalle') }}</h2>
			<div class="tableau-defilant">
				<table v-if="appareils.length > 0">
					<thead>
						<tr>
							<th scope="col">{{ $t('appareil') }}</th>
							<th scope="col">{{ $t('allerRetour') }}</th>
							<th scope="col">{{ $t('erreurHorloge') }}</th>
							<th scope="col">{{ $t('stabilite') }}</th>
							<th scope="col">{{ $t('ouverturesTardives') }}</th>
						</tr>
					</thead>
					<tbody>
						<tr v-for="a in appareils" :key="'appareil_' + a.uid" :class="{ moi: a.uid === identifiant }">
							<th scope="row">{{ nomAppareil(a.uid) }}</th>
							<td>{{ a.allerRetour === null ? '–' : a.allerRetour + ' ms' }}</td>
							<td>±{{ a.incertitude === null ? '–' : a.incertitude }} ms</td>
							<td :class="{ alerte: a.instable }">{{ a.instable ? $t('instable') : $t('stable') }}</td>
							<td>{{ a.tardifs }}</td>
						</tr>
					</tbody>
				</table>
				<p class="vide" v-else>{{ $t('aucunAppareil') }}</p>
			</div>
		</section>

		<section class="bloc">
			<h2 class="avec-navigation">
				<span>{{ $t('manches') }}</span>
				<span class="navigation" v-if="manches.length > 0">
					<button type="button" :disabled="indexAffiche <= 0" :title="$t('manchePrecedente')" :aria-label="$t('manchePrecedente')" @click="choisirManche(indexAffiche - 1)"><i class="material-icons" aria-hidden="true">chevron_left</i></button>
					<span class="position">{{ indexAffiche + 1 }} / {{ manches.length }}</span>
					<button type="button" :disabled="indexAffiche >= manches.length - 1" :title="$t('mancheSuivante')" :aria-label="$t('mancheSuivante')" @click="choisirManche(indexAffiche + 1)"><i class="material-icons" aria-hidden="true">chevron_right</i></button>
				</span>
			</h2>
			<template v-if="chrono">
				<p class="sous-titre">
					{{ chrono.question >= 0 ? $t('question') + ' ' + (chrono.question + 1) : '' }}
					<span v-if="chrono.gagnant"> · {{ $t('gagnant') }} {{ nomAppareil(chrono.gagnant) }}</span>
				</p>
				<ul class="legende" aria-hidden="true">
					<li><svg width="12" height="12"><circle class="m-allumage" cx="6" cy="6" r="4" /></svg>{{ $t('allumage') }}</li>
					<li><svg width="12" height="12"><path class="m-appui" d="M6 1 L11 6 L6 11 L1 6 Z" /></svg>{{ $t('appui') }}</li>
					<li><svg width="12" height="12"><rect class="m-arrivee" x="2" y="2" width="8" height="8" rx="1" /></svg>{{ $t('arrivee') }}</li>
					<li><svg width="14" height="12"><rect class="fenetre" x="0" y="1" width="14" height="10" /></svg>{{ $t('fenetreCollecte') }}</li>
				</ul>
				<svg class="chronologie" :viewBox="'0 0 ' + T.l + ' ' + hauteurChrono" role="img" :aria-label="$t('manches') + ' ' + (indexAffiche + 1)">
					<rect class="fenetre" v-if="chrono.fenetre" :x="xChrono(chrono.fenetre.debut)" y="0" :width="xChrono(chrono.fenetre.fin) - xChrono(chrono.fenetre.debut)" :height="hauteurChrono - 16">
						<title>{{ $t('fenetreCollecte') }}: {{ chrono.fenetre.debut }}–{{ chrono.fenetre.fin }} ms</title>
					</rect>
					<g v-for="t in graduationsChrono" :key="'graduation_' + t">
						<line class="grille" :x1="xChrono(t)" :x2="xChrono(t)" y1="0" :y2="hauteurChrono - 16" />
						<text class="graduation" :x="xChrono(t)" :y="hauteurChrono - 4" text-anchor="middle">{{ t }}</text>
					</g>
					<line class="ouverture" :x1="xChrono(0)" :x2="xChrono(0)" y1="0" :y2="hauteurChrono - 16" />
					<g v-for="(c, i) in chrono.couloirs" :key="'couloir_' + c.uid" :transform="'translate(0,' + (i * T.couloir) + ')'">
						<text class="nom-couloir" x="0" :y="T.couloir / 2 + 4">{{ tronquer(nomAppareil(c.uid), 11) }}</text>
						<line class="couloir" :x1="xChrono(Math.min(c.allume ?? 0, c.pression ?? 0, 0))" :x2="xChrono(c.recu ?? c.pression ?? c.allume ?? 0)" :y1="T.couloir / 2" :y2="T.couloir / 2" />
						<circle class="m-allumage" v-if="c.allume !== null" :cx="xChrono(c.allume)" :cy="T.couloir / 2" r="4"><title>{{ nomAppareil(c.uid) }} · {{ $t('allumage') }} {{ signe(c.allume) }} ms{{ c.tardif ? ' · ' + $t('ouvertureTardive') : '' }}</title></circle>
						<path class="m-appui" v-if="c.pression !== null" :d="losange(xChrono(c.pression), T.couloir / 2)"><title>{{ nomAppareil(c.uid) }} · {{ $t('appui') }} {{ signe(c.pression) }} ms · {{ statutBuzz(c.statut) }}</title></path>
						<rect class="m-arrivee" v-if="c.recu !== null" :x="xChrono(c.recu) - 4" :y="T.couloir / 2 - 4" width="8" height="8" rx="1"><title>{{ nomAppareil(c.uid) }} · {{ $t('arrivee') }} {{ signe(c.recu) }} ms</title></rect>
						<text class="drapeau" :x="T.l" :y="T.couloir / 2 + 4" text-anchor="end">{{ [c.tardif ? $t('ouvertureTardive') : '', c.instable ? $t('connexionInstable') : '', c.statut === 'rejete' ? $t('rejete') : ''].filter(Boolean).join(' · ') }}</text>
					</g>
				</svg>
				<p class="legende-graphique">{{ $t('legendeChronologie') }}</p>
			</template>
			<p class="vide" v-else>{{ $t('aucuneManche') }}</p>
		</section>

		<section class="bloc">
			<h2>{{ $t('calculs') }}</h2>
			<div class="formule">
				<code>offset = server − (sent + ack) / 2</code>
				<code class="valeurs" v-if="dernier">= {{ Math.round(dernier.serveur - dernier.envoi) }} − (0 + {{ Math.round(dernier.allerRetour) }}) / 2 = {{ signe(dernier.serveur - dernier.envoi - dernier.allerRetour / 2) }} ms</code>
				<details>
					<summary>{{ $t('pourquoi') }}</summary>
					<p>Cristian's algorithm. This phone writes a server timestamp and times the round trip. The server stamped its time somewhere in the middle of that trip, so the server's clock minus the trip's midpoint is how far this phone's clock is from the server's. Times above are relative to when the request was sent. Every 20 s (every 3 s while Nerd View is open) it measures again and keeps the sample with the shortest round trip, because long trips are usually lopsided.</p>
				</details>
			</div>
			<div class="formule">
				<code>error = round trip / 2</code>
				<code class="valeurs" v-if="meilleur">= {{ Math.round(meilleur.allerRetour) }} / 2 = ±{{ Math.round(meilleur.incertitude) }} ms</code>
				<details>
					<summary>{{ $t('pourquoi') }}</summary>
					<p>We don't know where in the round trip the server stamped its time, so the offset can be off by at most half the trip. Above {{ seuilInstable }} ms the device counts as an <a :href="lienGlossaire" target="_blank" rel="noopener">Unstable connection</a>, and Close calls get a wider margin.</p>
				</details>
			</div>
			<div class="formule">
				<code>press = opening + reaction</code>
				<code class="valeurs" v-if="monDernierBuzz && !monDernierBuzz.tardif">= {{ monDernierBuzz.ouverture }} + {{ monDernierBuzz.reaction }} ms</code>
				<code>late start: press = opening + (pressed − lit)</code>
				<code class="valeurs" v-if="monDernierBuzz && monDernierBuzz.tardif">= {{ monDernierBuzz.ouverture }} + {{ monDernierBuzz.reaction }} ms</code>
				<details>
					<summary>{{ $t('pourquoi') }}</summary>
					<p>Every buzzer lights up at the same scheduled moment on the Shared clock, and a press is stamped with the Shared-clock time on the phone that was pressed. If a phone heard about the opening too late, it lights up as soon as it can and counts the reaction from when it actually lit, so a slow connection never costs anyone. After the first buzz arrives the host waits {{ fenetre }} ms for slower ones, then the earliest press wins. See the <a :href="lienGlossaire" target="_blank" rel="noopener">glossary</a> and <a :href="lienDecision" target="_blank" rel="noopener">why buzzes are judged this way</a>.</p>
				</details>
			</div>
			<div class="formule">
				<code>close call: margin &lt; {{ margeSerree }} ms ({{ margeSerreeInstable }} ms if unstable)</code>
			</div>
		</section>

		<section class="bloc">
			<h2>{{ $t('essais') }}</h2>
			<div class="actions-essais" v-if="animateur">
				<button type="button" class="bouton secondaire" :disabled="!entreQuestions || flashEnCours" @click="lancerFlash">{{ $t('flashSynchro') }}</button>
				<button type="button" class="bouton secondaire" :disabled="!entreQuestions" @click="lancerTap" v-if="!tapEnCours">{{ $t('testTape') }}</button>
				<button type="button" class="bouton" @click="terminerTap" v-else>{{ $t('terminerTest') }}</button>
				<p class="aide" v-if="!entreQuestions">{{ $t('entreQuestions') }}</p>
			</div>
			<details>
				<summary>{{ $t('commentEssais') }}</summary>
				<p>Sync flash: 3 s after the host presses it, every phone flashes white (and beeps if its sound is on) at the same Shared-clock moment. Film all the phones in slow motion (240 fps ≈ 4 ms per frame) or record the beeps to see how close they really are. Each phone reports how late its timer fired and when the next frame was drawn.</p>
				<p>Tap test: drop a book across all the phones at once, {{ chutesDemandees }} times. Taps within {{ fenetreTap }} ms count as one drop. Each phone shows its average lead (−) or lag (+) against the room's middle phone, ± spread. That difference is mostly touch delay, which is never corrected: it is for curiosity only and never changes who wins.</p>
			</details>
			<div class="resultat-essai" v-if="dernierFlash">
				<h3>{{ $t('flashSynchro') }}</h3>
				<ul>
					<li v-for="(r, uid) in dernierFlash.resultats" :key="'flash_' + uid">
						<span class="qui">{{ nomAppareil(uid) }}</span>
						<span class="valeur">{{ signe(r.ecart) }} ms</span>
						<span class="discret">{{ $t('image') }} {{ signe(r.image) }} ms · ±{{ r.incertitude }} ms</span>
					</li>
				</ul>
				<p class="vide" v-if="Object.keys(dernierFlash.resultats).length === 0">{{ $t('enAttente') }}</p>
			</div>
			<div class="resultat-essai" v-if="dernierTap">
				<h3>{{ $t('testTape') }} <span class="discret">· {{ $t('chutesComptees', { n: analyseTap.chutes }) }}</span></h3>
				<ul>
					<li v-for="(r, uid) in analyseTap.appareils" :key="'tap_' + uid">
						<span class="qui">{{ nomAppareil(uid) }}</span>
						<span class="valeur">{{ signe(r.ecart) }} ms ± {{ r.dispersion }}</span>
						<span class="discret">{{ $t('chutesComptees', { n: r.chutes }) }}</span>
					</li>
				</ul>
				<p class="vide" v-if="Object.keys(analyseTap.appareils).length === 0">{{ $t('enAttente') }}</p>
			</div>
		</section>

		<section class="bloc">
			<button type="button" class="bouton secondaire telecharger" @click="telecharger"><i class="material-icons" aria-hidden="true">get_app</i> {{ $t('telechargerDiagnostics') }}</button>
		</section>
	</aside>
</template>

<script>
import fileSaver from 'file-saver'
import { maintenant, maintenantAppareil, etatHorloge, abonnerHorloge, mesurerSouvent } from '#root/renderer/horloge.js'
import { incertitudeInstable, fenetreCollecte } from '#root/renderer/buzz.js'
import { lireManches, chronologie, lignesAppareils, lireEssais, analyserTaps, tapsDeTest, csvDiagnostics, avanceFlash, chutesDemandees, fenetreTap } from '#root/renderer/mesures.js'
const { saveAs } = fileSaver

const depot = 'https://github.com/jdlee77/BuzzIt/blob/main/'

export default {
	name: 'BuzzItNerdView',
	props: {
		salle: String,
		identifiant: String,
		animateur: Boolean,
		statutQuestion: String,
		nomDe: Function
	},
	data () {
		return {
			horloge: etatHorloge(),
			instantPartage: maintenant(),
			instantAppareil: maintenantAppareil(),
			diagnostics: {},
			manchesBrutes: {},
			essaisBruts: {},
			indexChoisi: -1,
			flashEnCours: false,
			G: { l: 320, h: 110, g: 34 },
			T: { l: 320, couloir: 24, g: 78, d: 92 },
			seuilInstable: incertitudeInstable,
			fenetre: fenetreCollecte,
			margeSerree: 30,
			margeSerreeInstable: 100,
			chutesDemandees,
			fenetreTap,
			lienGlossaire: depot + 'CONTEXT.md',
			lienDecision: depot + 'docs/adr/0001-judge-buzzes-by-press-time.md'
		}
	},
	computed: {
		meilleur () {
			return this.horloge.meilleur
		},
		dernier () {
			return this.horloge.dernier
		},
		historique () {
			return this.horloge.historique
		},
		reference () {
			return this.meilleur ? this.meilleur.decalage : 0
		},
		instableIci () {
			return this.horloge.incertitude > incertitudeInstable
		},
		depuisSynchro () {
			if (!this.dernier) return 0
			return Math.max(0, Math.round((this.instantAppareil - this.dernier.accuse) / 1000))
		},
		echelleHorloge () {
			let max = 10
			this.historique.forEach((e) => {
				max = Math.max(max, Math.abs(e.decalage - this.reference) + e.incertitude, Math.abs(e.retenu - this.reference))
			})
			const pas = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000]
			return pas.find((p) => p >= max) || Math.ceil(max / 1000) * 1000
		},
		manches () {
			return lireManches(this.manchesBrutes)
		},
		indexAffiche () {
			if (this.manches.length === 0) return -1
			return this.indexChoisi < 0 || this.indexChoisi >= this.manches.length ? this.manches.length - 1 : this.indexChoisi
		},
		chrono () {
			return this.indexAffiche < 0 ? null : chronologie(this.manches[this.indexAffiche])
		},
		hauteurChrono () {
			return Math.max(1, this.chrono ? this.chrono.couloirs.length : 1) * this.T.couloir + 16
		},
		bornesChrono () {
			if (!this.chrono) return { min: 0, max: 1 }
			const marge = Math.max(20, (this.chrono.max - this.chrono.min) * 0.05)
			return { min: this.chrono.min - marge, max: this.chrono.max + marge }
		},
		graduationsChrono () {
			const { min, max } = this.bornesChrono
			const pas = [50, 100, 200, 250, 500, 1000, 2000, 5000].find((p) => (max - min) / p <= 5) || 10000
			const liste = []
			for (let t = Math.ceil(min / pas) * pas; t <= max; t += pas) liste.push(t)
			return liste
		},
		appareils () {
			return lignesAppareils(this.diagnostics, this.manches)
		},
		essais () {
			return lireEssais(this.essaisBruts)
		},
		dernierFlash () {
			return this.essais.find((e) => e.type === 'flash') || null
		},
		dernierTap () {
			return this.essais.find((e) => e.type === 'tape') || null
		},
		tapEnCours () {
			return this.dernierTap !== null && this.dernierTap.fin === null
		},
		analyseTap () {
			return this.dernierTap ? analyserTaps(tapsDeTest(this.dernierTap)) : { chutes: 0, appareils: {} }
		},
		entreQuestions () {
			return this.statutQuestion !== 'reponses'
		},
		// This device's latest counted press, for the press formula.
		monDernierBuzz () {
			for (let i = this.manches.length - 1; i >= 0; i--) {
				const manche = this.manches[i]
				const buzz = manche.buzzs.find((b) => b.repondant === this.identifiant && Number.isFinite(b.pression))
				if (buzz) return { ouverture: manche.ouverture, reaction: Math.round(buzz.pression - manche.ouverture), tardif: buzz.tardif === true }
			}
			return null
		}
	},
	mounted () {
		mesurerSouvent(true)
		this.arreterHorloge = abonnerHorloge((etat) => {
			this.horloge = etat
		})
		this.arreterEcoute = this.$socket.ecouterDiagnostics((partie, valeur) => {
			if (partie === 'diagnostics') this.diagnostics = valeur
			else if (partie === 'manches') this.manchesBrutes = valeur
			else if (partie === 'essais') this.essaisBruts = valeur
		})
		this.minuteur = setInterval(() => {
			this.instantPartage = maintenant()
			this.instantAppareil = maintenantAppareil()
		}, 53)
	},
	beforeUnmount () {
		mesurerSouvent(false)
		this.arreterHorloge?.()
		this.arreterEcoute?.()
		clearInterval(this.minuteur)
	},
	methods: {
		formaterHeure (t) {
			const date = new Date(t)
			const deux = (n) => String(n).padStart(2, '0')
			return deux(date.getHours()) + ':' + deux(date.getMinutes()) + ':' + deux(date.getSeconds()) + '.' + String(date.getMilliseconds()).padStart(3, '0')
		},
		signe (ms) {
			if (!Number.isFinite(Number(ms))) return '–'
			const n = Math.round(Number(ms))
			return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n)
		},
		tronquer (texte, n) {
			return texte.length > n ? texte.slice(0, n - 1) + '…' : texte
		},
		nomAppareil (uid) {
			const ligne = this.diagnostics[uid]
			if (ligne && ligne.animateur === true) return this.$t('animateur')
			const nom = (this.nomDe && this.nomDe(uid)) || (ligne && ligne.nom) || '?'
			return uid === this.identifiant ? nom + ' (' + this.$t('vous') + ')' : nom
		},
		statutBuzz (statut) {
			return statut === 'compte' ? this.$t('compte') : statut === 'rejete' ? this.$t('rejete') : statut === 'apres' ? this.$t('apresGagnant') : ''
		},
		xHorloge (i) {
			const n = this.historique.length
			return this.G.g + 6 + (n < 2 ? 0 : (i / (n - 1)) * (this.G.l - this.G.g - 12))
		},
		yHorloge (v) {
			const e = this.echelleHorloge
			const borne = Math.max(-e, Math.min(e, v))
			return 8 + ((e - borne) / (2 * e)) * (this.G.h - 16)
		},
		xChrono (t) {
			const { min, max } = this.bornesChrono
			return this.T.g + ((t - min) / (max - min || 1)) * (this.T.l - this.T.g - this.T.d)
		},
		losange (x, y) {
			return 'M' + x + ' ' + (y - 6) + ' L' + (x + 6) + ' ' + y + ' L' + x + ' ' + (y + 6) + ' L' + (x - 6) + ' ' + y + ' Z'
		},
		choisirManche (index) {
			this.indexChoisi = index
		},
		lancerFlash () {
			if (!this.entreQuestions) return
			this.flashEnCours = true
			this.$socket.emit('essai', { salle: this.salle, type: 'flash', moment: Math.round(maintenant() + avanceFlash) })
			setTimeout(() => {
				this.flashEnCours = false
			}, avanceFlash + 500)
		},
		lancerTap () {
			if (!this.entreQuestions) return
			this.$socket.emit('essai', { salle: this.salle, type: 'tape' })
		},
		terminerTap () {
			if (this.dernierTap) this.$socket.emit('finessai', { salle: this.salle, id: this.dernierTap.id })
		},
		telecharger () {
			const csv = csvDiagnostics({ manches: this.manches, essais: this.essais, nomDe: (uid) => this.nomAppareil(uid) })
			saveAs(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), 'buzzit-diagnostics-' + this.salle + '.csv')
		}
	}
}
</script>

<style scoped>
#nerd-view {
	font-variant-numeric: tabular-nums;
	font-size: 14px;
	color: var(--text);
}

#nerd-view.dessous {
	width: min(560px, 100% - 32px);
	margin: 24px auto 32px;
}

#nerd-view.cote {
	width: 100%;
	max-width: 1024px;
	margin: 0 auto 40px;
	padding: 0 20px;
}

@media screen and (min-width: 1100px) {
	#nerd-view.cote {
		position: fixed;
		top: 40px;
		bottom: 60px;
		right: 0;
		width: 400px;
		max-width: none;
		margin: 0;
		padding: 20px 20px 40px;
		overflow-y: auto;
		background: var(--bg);
		border-left: 1px solid var(--line);
		z-index: 5;
	}
}

.bloc {
	padding: 14px 16px;
	margin-bottom: 12px;
	border: 1px solid var(--line-strong);
	border-radius: 12px;
	background: var(--panel);
}

h2 {
	font-size: 13px;
	font-weight: 500;
	color: var(--muted);
	text-transform: uppercase;
	letter-spacing: 0.06em;
	margin-bottom: 10px;
}

h2.avec-navigation {
	display: flex;
	align-items: center;
	justify-content: space-between;
}

.navigation {
	display: flex;
	align-items: center;
	gap: 4px;
	text-transform: none;
	letter-spacing: 0;
}

.navigation button {
	display: flex;
	color: var(--text);
	cursor: pointer;
	border-radius: 6px;
}

.navigation button:disabled {
	color: var(--line-strong);
	cursor: default;
}

.navigation button:not(:disabled):hover {
	background: var(--raised);
}

h3 {
	font-size: 14px;
	font-weight: 600;
	margin: 12px 0 4px;
}

dl.horloges,
dl.chiffres {
	display: grid;
	grid-template-columns: 1fr 1fr;
	gap: 8px 16px;
}

dl.horloges {
	margin-bottom: 12px;
}

dt {
	color: var(--muted);
	font-size: 12px;
}

dd {
	font-size: 15px;
	font-weight: 500;
}

dd.horloge {
	font-size: 20px;
	font-weight: 600;
	color: var(--green);
	letter-spacing: -0.01em;
}

dd.horloge.discret,
.discret {
	color: var(--muted);
}

.alerte {
	color: var(--amber);
}

.graphique {
	margin-top: 14px;
}

figcaption,
.legende-graphique,
.sous-titre,
.aide,
.vide {
	color: var(--muted);
	font-size: 12px;
}

.legende-graphique {
	margin-top: 4px;
}

svg {
	display: block;
	width: 100%;
	height: auto;
	overflow: visible;
}

.axe,
.grille {
	stroke: var(--line-strong);
	stroke-width: 1;
}

.grille {
	stroke: var(--line);
}

.graduation {
	fill: var(--muted);
	font-size: 10px;
}

.barre-erreur {
	stroke: var(--edge);
	stroke-width: 2;
	stroke-linecap: round;
}

.point-mesure {
	fill: var(--green);
	stroke: var(--panel);
	stroke-width: 2;
}

.cible {
	fill: transparent;
}

.retenu {
	fill: none;
	stroke: var(--text);
	stroke-width: 2;
	stroke-dasharray: 4 3;
}

.tableau-defilant {
	overflow-x: auto;
}

table {
	width: 100%;
	border-collapse: collapse;
	font-size: 13px;
}

th,
td {
	text-align: right;
	padding: 5px 4px;
	border-top: 1px solid var(--line);
	white-space: nowrap;
}

thead th {
	color: var(--muted);
	font-weight: 500;
	font-size: 12px;
	border-top: none;
	white-space: normal;
	vertical-align: bottom;
}

th[scope=row],
thead th:first-child {
	text-align: left;
	font-weight: 500;
	max-width: 120px;
	overflow: hidden;
	text-overflow: ellipsis;
}

tr.moi th[scope=row] {
	font-weight: 700;
}

.sous-titre {
	margin-bottom: 6px;
}

.legende {
	display: flex;
	flex-wrap: wrap;
	gap: 4px 12px;
	list-style: none;
	color: var(--muted);
	font-size: 12px;
	margin-bottom: 6px;
}

.legende li {
	display: flex;
	align-items: center;
	gap: 4px;
}

.legende svg {
	width: auto;
}

.fenetre {
	fill: rgb(255 201 77 / 0.12);
	stroke: rgb(255 201 77 / 0.35);
	stroke-width: 1;
}

.ouverture {
	stroke: var(--text);
	stroke-width: 1;
	stroke-dasharray: 2 2;
}

.couloir {
	stroke: var(--line-strong);
	stroke-width: 2;
}

.nom-couloir {
	fill: var(--text);
	font-size: 11px;
}

.drapeau {
	fill: var(--amber);
	font-size: 9px;
}

.m-allumage {
	fill: var(--panel);
	stroke: var(--muted);
	stroke-width: 2;
}

.m-appui {
	fill: var(--green);
	stroke: var(--panel);
	stroke-width: 2;
}

.m-arrivee {
	fill: var(--amber);
	stroke: var(--panel);
	stroke-width: 2;
}

.formule {
	padding: 8px 0;
	border-top: 1px solid var(--line);
}

.formule:first-of-type {
	border-top: none;
	padding-top: 0;
}

code {
	display: block;
	font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
	font-size: 12.5px;
	line-height: 1.6;
	overflow-wrap: anywhere;
}

code.valeurs {
	color: var(--green);
	padding-left: 1em;
}

details {
	margin-top: 4px;
	color: var(--muted);
	font-size: 13px;
	line-height: 1.5;
}

summary {
	cursor: pointer;
	font-size: 12px;
}

details p {
	margin-top: 6px;
}

details a {
	color: var(--text);
	text-decoration: underline;
	text-underline-offset: 0.2em;
}

.actions-essais {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
	margin-bottom: 8px;
}

.actions-essais .aide {
	width: 100%;
}

.bouton {
	display: inline-flex;
	align-items: center;
	gap: 6px;
	font-weight: 500;
	font-size: 14px;
	height: 36px;
	padding: 0 14px;
	cursor: pointer;
	color: var(--bg);
	background: var(--text);
	border: 1px solid var(--text);
	border-radius: 8px;
}

.bouton.secondaire {
	color: var(--text);
	background: var(--raised);
	border-color: var(--line-strong);
}

.bouton.secondaire:not(:disabled):hover {
	background: var(--raised-hover);
}

.bouton:disabled {
	opacity: 0.5;
	cursor: default;
}

.bouton .material-icons {
	font-size: 18px;
}

.telecharger {
	width: 100%;
	justify-content: center;
}

.resultat-essai ul {
	list-style: none;
}

.resultat-essai li {
	display: flex;
	flex-wrap: wrap;
	gap: 2px 8px;
	padding: 4px 0;
	border-top: 1px solid var(--line);
}

.resultat-essai .qui {
	flex: 1;
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.resultat-essai .valeur {
	font-weight: 600;
}

.resultat-essai .discret {
	width: 100%;
	font-size: 12px;
}
</style>
