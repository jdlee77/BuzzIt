<template>
	<div id="section-groupes" class="section">
		<h3>{{ $t('groupes') }}</h3>
		<div class="parametre" role="radiogroup" aria-labelledby="titre-parametre-modeGroupes">
			<span id="titre-parametre-modeGroupes" class="libelle">{{ $t('jouerEnGroupes') }}</span>
			<label class="bouton-radio">{{ $t('oui') }}
				<input id="mode-groupes-oui" type="radio" name="mode-groupes" :checked="modeGroupes === true" @change="modifierMode(true)" :disabled="disabled">
				<span class="coche" />
			</label>
			<label class="bouton-radio">{{ $t('non') }}
				<input id="mode-groupes-non" type="radio" name="mode-groupes" :checked="modeGroupes === false" @change="modifierMode(false)" :disabled="disabled">
				<span class="coche" />
			</label>
		</div>

		<template v-if="modeGroupes">
			<div class="actions-groupes">
				<label for="nombre-groupes">{{ $t('nombreGroupes') }}</label>
				<input id="nombre-groupes" type="number" :min="2" :max="nombreMaxGroupes" v-model.number="nombreGroupes" :disabled="disabled">
				<button type="button" class="bouton" :disabled="disabled || participants.length === 0" @click="repartirAleatoirement">
					<i class="material-icons" aria-hidden="true">shuffle</i><span>{{ $t('repartirAleatoirement') }}</span>
				</button>
				<button type="button" class="bouton" :disabled="disabled || groupes.length >= nombreMaxGroupes" @click="ajouterGroupe">
					<i class="material-icons" aria-hidden="true">add</i><span>{{ $t('ajouterGroupe') }}</span>
				</button>
			</div>

			<div class="liste-groupes" v-if="groupes.length > 0">
				<div class="groupe" v-for="groupe in groupes" :key="groupe.identifiant">
					<div class="entete-groupe">
						<span class="icone-groupe" :style="{ backgroundColor: definirCouleurGroupe(groupe.nom) }" aria-hidden="true"><i class="material-icons">groups</i></span>
						<input type="text" :value="groupe.nom" maxlength="50" :aria-label="$t('nomGroupe')" :disabled="disabled" @change="renommerGroupe(groupe.identifiant, $event)">
						<button type="button" class="icone" :disabled="disabled" :title="$t('supprimerGroupe')" :aria-label="$t('supprimerGroupe') + ' ' + groupe.nom" @click="supprimerGroupe(groupe.identifiant)"><i class="material-icons" aria-hidden="true">delete</i></button>
					</div>
					<ul class="membres" v-if="groupe.membres.length > 0">
						<li class="membre" :class="{'deconnecte': !verifierConnexion(membre)}" v-for="membre in groupe.membres" :key="groupe.identifiant + '_' + membre">
							<span class="avatar"><img :src="$urlAvatar(definirInfosParticipant(membre).avatar)" alt="" v-if="definirInfosParticipant(membre).avatar !== ''"></span>
							<span class="nom">{{ definirInfosParticipant(membre).nom }}</span>
							<select :value="groupe.identifiant" :aria-label="$t('groupeDe', { nom: definirInfosParticipant(membre).nom })" :disabled="disabled" @change="deplacerParticipant(membre, $event.target.value)">
								<option value="">{{ $t('nonAffecte') }}</option>
								<option v-for="item in groupes" :value="item.identifiant" :key="'option_' + membre + '_' + item.identifiant">{{ item.nom }}</option>
							</select>
						</li>
					</ul>
					<span class="vide" v-else>{{ $t('aucunMembre') }}</span>
				</div>
			</div>
			<span class="vide" v-else>{{ $t('aucunGroupe') }}</span>

			<div class="non-affectes" v-if="participantsNonAffectes.length > 0">
				<h4>{{ $t('participantsNonAffectes') }}</h4>
				<ul class="membres">
					<li class="membre" v-for="participant in participantsNonAffectes" :key="'non_affecte_' + participant.identifiant">
						<span class="avatar"><img :src="$urlAvatar(participant.avatar)" alt=""></span>
						<span class="nom">{{ participant.nom }}</span>
						<select value="" :aria-label="$t('groupeDe', { nom: participant.nom })" :disabled="disabled || groupes.length === 0" @change="deplacerParticipant(participant.identifiant, $event.target.value)">
							<option value="">{{ $t('nonAffecte') }}</option>
							<option v-for="item in groupes" :value="item.identifiant" :key="'option_' + participant.identifiant + '_' + item.identifiant">{{ item.nom }}</option>
						</select>
					</li>
				</ul>
			</div>
		</template>
	</div>
</template>

<script>
export default {
	name: 'BuzzItGroupes',
	props: {
		definirCouleurGroupe: Function,
		modeGroupes: Boolean,
		groupes: Array,
		participants: Array,
		utilisateurs: Array,
		disabled: Boolean
	},
	data () {
		return {
			nombreGroupes: 2,
			nombreMaxGroupes: 50,
			longueurMaxNomGroupe: 50
		}
	},
	computed: {
		participantsNonAffectes () {
			const membres = this.groupes.flatMap((groupe) => groupe.membres)
			return this.participants.filter((participant) => !membres.includes(participant.identifiant))
		}
	},
	created () {
		if (this.groupes.length > 1) {
			this.nombreGroupes = this.groupes.length
		}
	},
	methods: {
		copierGroupes () {
			return this.groupes.map((groupe) => ({ identifiant: groupe.identifiant, nom: groupe.nom, membres: [...groupe.membres] }))
		},
		creerIdentifiant (groupes = []) {
			let identifiant = ''
			do {
				identifiant = 'g' + Math.random().toString(36).slice(2, 10)
			} while (identifiant === 'g' || [...this.groupes, ...groupes].some((groupe) => groupe.identifiant === identifiant))
			return identifiant
		},
		emettre (modeGroupes, groupes) {
			this.$emit('modifier', { modeGroupes: modeGroupes, groupes: groupes })
		},
		modifierMode (modeGroupes) {
			const groupes = this.copierGroupes()
			if (modeGroupes && groupes.length === 0) {
				for (let i = 0; i < this.nombreGroupes; i++) {
					groupes.push({ identifiant: this.creerIdentifiant(groupes), nom: this.$t('groupe') + ' ' + (i + 1), membres: [] })
				}
			}
			this.emettre(modeGroupes, groupes)
		},
		definirInfosParticipant (identifiant) {
			const participant = this.participants.find((item) => item.identifiant === identifiant) || this.utilisateurs.find((item) => item.identifiant === identifiant)
			return { nom: participant?.nom || '?', avatar: participant?.avatar || '' }
		},
		verifierConnexion (identifiant) {
			return this.participants.some((participant) => participant.identifiant === identifiant)
		},
		repartirAleatoirement () {
			const nombreGroupesValide = Math.min(Math.max(parseInt(this.nombreGroupes) || 2, 2), this.nombreMaxGroupes)
			this.nombreGroupes = nombreGroupesValide
			const participants = [...new Set([...this.participants.map((participant) => participant.identifiant), ...this.groupes.flatMap((groupe) => groupe.membres)])]
			for (let i = participants.length - 1; i > 0; i--) {
				const j = Math.floor(Math.random() * (i + 1))
				const temp = participants[i]
				participants[i] = participants[j]
				participants[j] = temp
			}
			const groupes = []
			for (let i = 0; i < nombreGroupesValide; i++) {
				if (this.groupes[i]) {
					groupes.push({ identifiant: this.groupes[i].identifiant, nom: this.groupes[i].nom, membres: [] })
				} else {
					groupes.push({ identifiant: this.creerIdentifiant(groupes), nom: this.$t('groupe') + ' ' + (i + 1), membres: [] })
				}
			}
			participants.forEach((participant, index) => {
				groupes[index % nombreGroupesValide].membres.push(participant)
			})
			this.emettre(true, groupes)
		},
		ajouterGroupe () {
			if (this.groupes.length >= this.nombreMaxGroupes) return
			const groupes = this.copierGroupes()
			groupes.push({ identifiant: this.creerIdentifiant(), nom: this.$t('groupe') + ' ' + (groupes.length + 1), membres: [] })
			this.emettre(true, groupes)
		},
		renommerGroupe (identifiant, event) {
			const nom = event.target.value.trim()
			const groupes = this.copierGroupes()
			const groupe = groupes.find((item) => item.identifiant === identifiant)
			if (!groupe) return
			if (nom === '' || nom.length > this.longueurMaxNomGroupe) {
				event.target.value = groupe.nom
				return
			}
			if (nom === groupe.nom) return
			groupe.nom = nom
			this.emettre(true, groupes)
		},
		supprimerGroupe (identifiant) {
			const groupes = this.copierGroupes().filter((groupe) => groupe.identifiant !== identifiant)
			this.emettre(true, groupes)
		},
		deplacerParticipant (participant, identifiantGroupe) {
			const groupes = this.copierGroupes()
			groupes.forEach((groupe) => {
				groupe.membres = groupe.membres.filter((membre) => membre !== participant)
			})
			const groupe = groupes.find((item) => item.identifiant === identifiantGroupe)
			if (groupe) {
				groupe.membres.push(participant)
			}
			this.emettre(true, groupes)
		}
	}
}
</script>

<style scoped>
#section-groupes h3 {
	display: block;
	width: 100%;
	font-weight: 700;
	font-size: 17px;
	margin-bottom: 15px;
	line-height: 1.2;
}

#section-groupes h4 {
	font-weight: 700;
	font-size: 16px;
	margin: 20px 0 10px;
}

#section-groupes .parametre {
	margin-bottom: 15px;
}

#section-groupes .libelle {
	display: block;
	font-size: 16px;
	margin-bottom: 10px;
}

#section-groupes .bouton-radio {
	display: inline-block;
	position: relative;
	padding-left: 30px;
	cursor: pointer;
	font-size: 16px;
	user-select: none;
	margin-right: 15px;
	line-height: 22px;
}

#section-groupes .bouton-radio input {
	position: absolute;
	opacity: 0;
	width: 1px;
	height: 1px;
	margin: 0;
}

#section-groupes .bouton-radio:has(input:focus-visible) .coche {
	outline: 3px solid var(--amber);
	outline-offset: 2px;
}

#section-groupes .coche {
	position: absolute;
	top: 0;
	left: 0;
	height: 22px;
	width: 22px;
	background-color: var(--raised);
	border: 1px solid var(--edge);
	border-radius: 50%;
}

#section-groupes .bouton-radio:hover input ~ .coche {
	background-color: var(--edge);
}

#section-groupes .bouton-radio input:checked ~ .coche {
	background-color: var(--green);
	border-color: var(--green);
}

#section-groupes .bouton-radio input:checked ~ .coche:after {
	content: '';
	position: absolute;
	top: 6px;
	left: 6px;
	width: 10px;
	height: 10px;
	border-radius: 50%;
	background: var(--panel);
}

#section-groupes .actions-groupes {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 10px 15px;
	margin-bottom: 20px;
}

#section-groupes .actions-groupes label {
	font-size: 16px;
}

#section-groupes .actions-groupes input[type="number"] {
	width: 80px;
	margin: 0;
	padding: 5px 10px;
}

#section-groupes .bouton {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	font-weight: 500;
	font-size: 14px;
	height: 36px;
	padding: 0 14px;
	cursor: pointer;
	color: var(--text);
	background: var(--raised);
	border: 1px solid var(--line-strong);
	border-radius: 8px;
}

#section-groupes .bouton:hover:not(:disabled) {
	background: var(--raised-hover);
}

#section-groupes .bouton i {
	font-size: 20px;
}

#section-groupes .bouton:disabled {
	opacity: 0.5;
	cursor: default;
}

#section-groupes .liste-groupes {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
	gap: 20px;
}

#section-groupes .groupe {
	border: 1px solid var(--line-strong);
	border-radius: 7px;
	padding: 10px;
}

#section-groupes .entete-groupe {
	display: flex;
	align-items: center;
	gap: 10px;
	margin-bottom: 10px;
}

#section-groupes .icone-groupe {
	display: inline-flex;
	justify-content: center;
	align-items: center;
	flex-shrink: 0;
	width: 36px;
	height: 36px;
	border-radius: 50%;
	color: var(--text);
}

#section-groupes .icone-groupe i {
	font-size: 22px;
}

#section-groupes .entete-groupe input[type="text"] {
	flex-grow: 1;
	font-weight: 700;
	padding: 5px 10px;
	margin: 0;
}

#section-groupes .icone {
	font-size: 24px;
	line-height: 1;
	cursor: pointer;
}

#section-groupes .icone:disabled {
	opacity: 0.4;
	cursor: default;
}

#section-groupes .membres .membre {
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 5px 0;
	border-top: 1px solid var(--line);
}

#section-groupes .membres .membre.deconnecte {
	opacity: 0.5;
}

#section-groupes .membre .avatar {
	flex-shrink: 0;
	width: 32px;
	height: 32px;
}

#section-groupes .membre .avatar img {
	width: 32px;
	height: 32px;
	border-radius: 50%;
	object-fit: cover;
}

#section-groupes .membre .nom {
	flex-grow: 1;
	font-size: 15px;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

#section-groupes select {
	max-width: 45%;
	font-size: 14px;
	border: 1px solid var(--line-strong);
	border-radius: 4px;
	padding: 4px 30px 4px 8px;
	background: var(--panel) url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" height="14" viewBox="0 0 29 14" width="29"><path fill="%23f3f3f4" d="M9.37727 3.625l5.08154 6.93523L19.54036 3.625" /></svg>') center right no-repeat;
	cursor: pointer;
}

#section-groupes select:disabled {
	cursor: default;
}

#section-groupes .groupe .vide {
	display: block;
	font-size: 15px;
	color: var(--muted);
}
</style>
