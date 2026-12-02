<template>
	<div id="page" v-if="role === 'animateur' && salles.includes(salle)">
		<a href="#conteneur" class="lien-evitement" @click.prevent="allerAuContenu">{{ $t('allerAuContenu') }}</a>
		<div class="lecteur-ecran" aria-live="polite">{{ annonce }}</div>
		<div id="salle" v-if="statut === ''">
			<header>
				<div id="conteneur-header">
					<a id="logo" :href="hote" :title="$t('accueil')" :aria-label="$t('accueil')" />

					<div id="titre" class="edition">
						<span class="titre">{{ titre }}</span>
						<button type="button" class="modifier" :disabled="disabled" :title="$t('modifierTitre')" :aria-label="$t('modifierTitre')" @click="afficherModaleTitre"><i class="material-icons" aria-hidden="true">edit</i></button>
					</div>

					<div id="boutons">
						<button type="button" class="recharger" :disabled="disabled" :title="$t('rechargerDonnees')" :aria-label="$t('rechargerDonnees')" @click="rechargerDonnees('notification')"><i class="material-icons" aria-hidden="true">sync</i></button>
						<button type="button" class="langues" :disabled="disabled" :title="$t('modifierLangue')" :aria-label="$t('modifierLangue')" @click="afficherModaleLangues"><i class="material-icons" aria-hidden="true">language</i></button>
					</div>
				</div>
			</header>

			<div id="conteneur" tabindex="-1" class="ascenseur avec-footer">
				<div class="section">
					<div class="informations">
						<span>{{ $t('lienParticipants') }}</span>
						<span class="lien">{{ hote.replace('http://', '').replace('https://', '') + '/#/p/' + salle }}</span>
						<button type="button" id="copier" class="icone" :disabled="disabled" :title="$t('copierLien')" :aria-label="$t('copierLien')"><i class="material-icons" aria-hidden="true">content_copy</i></button>
						<button type="button" id="afficher" class="icone" :disabled="disabled" :title="$t('afficherCodeQR')" :aria-label="$t('afficherCodeQR')" @click="afficherCodeQR"><i class="material-icons" aria-hidden="true">qr_code</i></button>
					</div>
				</div>

				<div id="section-parametres" class="section">
					<h3>{{ $t('parametres') }}</h3>
					<div class="conteneur-parametres" role="group" :aria-label="$t('parametres')">
						<div class="parametre" role="radiogroup" aria-labelledby="titre-parametre-reponses">
							<h3 id="titre-parametre-reponses">{{ $t('reponses') }}</h3>
							<label class="bouton-radio">{{ $t('orales') }}
								<input id="reponses-orales" type="radio" name="reponses" :checked="options.reponses === 'orales'" @change="modifierParametres('reponses', 'orales')" :disabled="disabled">
								<span class="coche" />
							</label>
							<label class="bouton-radio">{{ $t('ecrites') }}
								<input id="reponses-ecrites" type="radio" name="reponses" :checked="options.reponses === 'ecrites'" @change="modifierParametres('reponses', 'ecrites')" :disabled="disabled">
								<span class="coche" />
							</label>
						</div>
						<div class="parametre" role="radiogroup" aria-labelledby="titre-parametre-activationBuzzer">
							<h3 id="titre-parametre-activationBuzzer">{{ $t('activationBuzzer') }}</h3>
							<label class="bouton-radio">{{ $t('immediate') }}
								<input id="buzzer-immediat" type="radio" name="buzzer" :checked="options.buzzer === 'immediate'" @change="modifierParametres('buzzer', 'immediate')" :disabled="disabled">
								<span class="coche" />
							</label>
							<label class="bouton-radio">{{ $t('avecDelaiAleatoire') }}
								<input id="buzzer-delai" type="radio" name="buzzer" :checked="options.buzzer === 'delai'" @change="modifierParametres('buzzer', 'delai')" :disabled="disabled">
								<span class="coche" />
							</label>
						</div>
						<div class="parametre">
							<h3><label for="son-buzzer">{{ $t('sonBuzzer') }}</label></h3>
							<div class="conteneur-son">
								<select id="son-buzzer" name="son-buzzer" :value="options.sonBuzzer" @change="modifierParametres('sonBuzzer', $event.target.value)" :disabled="disabled">
									<option v-for="son in sons.sonBuzzer" :value="son" :key="'sonBuzzer_' + son">{{ $t('son_' + son) }}</option>
								</select>
								<button type="button" class="icone" :disabled="disabled || options.sonBuzzer === 'aucun'" :title="$t('ecouterSon')" :aria-label="$t('ecouterSon')" @click="lireSon('sonBuzzer', options.sonBuzzer)"><i class="material-icons" aria-hidden="true">play_arrow</i></button>
							</div>
						</div>
						<div class="parametre">
							<h3><label for="son-bonne-reponse">{{ $t('sonBonneReponse') }}</label></h3>
							<div class="conteneur-son">
								<select id="son-bonne-reponse" name="son-bonne-reponse" :value="options.sonBonneReponse" @change="modifierParametres('sonBonneReponse', $event.target.value)" :disabled="disabled">
									<option v-for="son in sons.sonBonneReponse" :value="son" :key="'sonBonneReponse_' + son">{{ $t('son_' + son) }}</option>
								</select>
								<button type="button" class="icone" :disabled="disabled || options.sonBonneReponse === 'aucun'" :title="$t('ecouterSon')" :aria-label="$t('ecouterSon')" @click="lireSon('sonBonneReponse', options.sonBonneReponse)"><i class="material-icons" aria-hidden="true">play_arrow</i></button>
							</div>
						</div>
						<div class="parametre">
							<h3><label for="son-mauvaise-reponse">{{ $t('sonMauvaiseReponse') }}</label></h3>
							<div class="conteneur-son">
								<select id="son-mauvaise-reponse" name="son-mauvaise-reponse" :value="options.sonMauvaiseReponse" @change="modifierParametres('sonMauvaiseReponse', $event.target.value)" :disabled="disabled">
									<option v-for="son in sons.sonMauvaiseReponse" :value="son" :key="'sonMauvaiseReponse_' + son">{{ $t('son_' + son) }}</option>
								</select>
								<button type="button" class="icone" :disabled="disabled || options.sonMauvaiseReponse === 'aucun'" :title="$t('ecouterSon')" :aria-label="$t('ecouterSon')" @click="lireSon('sonMauvaiseReponse', options.sonMauvaiseReponse)"><i class="material-icons" aria-hidden="true">play_arrow</i></button>
							</div>
						</div>
						<div class="parametre">
							<h3>{{ $t('pointsBonneReponse') }}</h3>
							<input type="number" :aria-label="$t('pointsBonneReponse')" name="points-bonne-reponse" :value="options.points" :min="1" @change="modifierParametres('points', $event.target.value)" :disabled="disabled">
						</div>
						<div class="parametre" role="radiogroup" aria-labelledby="titre-parametre-activerPointsRetranches">
							<h3 id="titre-parametre-activerPointsRetranches">{{ $t('activerPointsRetranches') }}</h3>
							<label class="bouton-radio">{{ $t('oui') }}
								<input id="points-retranches-oui" type="radio" name="points-retranches" :checked="options.pointsRetranchesActives === true" @change="modifierParametres('pointsRetranchesActives', true)" :disabled="disabled">
								<span class="coche" />
							</label>
							<label class="bouton-radio">{{ $t('non') }}
								<input id="points-retranches-non" type="radio" name="points-retranches" :checked="options.pointsRetranchesActives === false" @change="modifierParametres('pointsRetranchesActives', false)" :disabled="disabled">
								<span class="coche" />
							</label>
						</div>
						<div class="parametre" v-if="options.pointsRetranchesActives">
							<h3>{{ $t('pointsMauvaiseReponse') }}</h3>
							<input type="number" :aria-label="$t('pointsMauvaiseReponse')" name="points-mauvaise-reponse" :value="options.pointsRetranches" :min="1" @change="modifierParametres('pointsRetranches', $event.target.value)" :disabled="disabled">
						</div>
						<div class="parametre" role="radiogroup" aria-labelledby="titre-parametre-autoriserScoreNegatif" v-if="options.pointsRetranchesActives">
							<h3 id="titre-parametre-autoriserScoreNegatif">{{ $t('autoriserScoreNegatif') }}</h3>
							<label class="bouton-radio">{{ $t('oui') }}
								<input id="score-negatif-oui" type="radio" name="score-negatif" :checked="options.scoreNegatif === true" @change="modifierParametres('scoreNegatif', true)" :disabled="disabled">
								<span class="coche" />
							</label>
							<label class="bouton-radio">{{ $t('non') }}
								<input id="score-negatif-non" type="radio" name="score-negatif" :checked="options.scoreNegatif === false" @change="modifierParametres('scoreNegatif', false)" :disabled="disabled">
								<span class="coche" />
							</label>
						</div>
					</div>
				</div>

				<Groupes :definir-couleur-groupe="definirCouleurGroupe" :mode-groupes="modeGroupes" :groupes="groupes" :participants="participantsAvecNom" :utilisateurs="donnees.utilisateurs || []" :disabled="disabled" @modifier="modifierGroupes" />

				<div class="section">
					<h3>{{ $t('listeParticipants') }}</h3>
					<div class="utilisateurs" v-if="utilisateursConnectes.length > 0">
						<div class="utilisateur" v-for="(utilisateur, index) in utilisateursConnectes" :key="'utilisateur_connecte_' + index">
							<button type="button" class="bannir" :disabled="disabled" :title="$t('bannirParticipant')" :aria-label="$t('bannirParticipant')" @click="bannir(utilisateur.identifiant)"><i class="material-icons" aria-hidden="true">block</i></button>
							<span class="avatar"><img :src="$urlAvatar(utilisateur.avatar)" :alt="'avatar' + index"></span>
							<span class="nom">{{ utilisateur.nom }}</span>
						</div>
					</div>
					<span class="vide" v-else>{{ $t('aucunParticipant') }}</span>
					<h3 v-if="utilisateursBannis.length > 0">{{ $t('listeParticipantsBannis') }}</h3>
					<div class="utilisateurs" v-if="utilisateursBannis.length > 0">
						<div class="utilisateur banni" v-for="(utilisateur, index) in utilisateursBannis" :key="'utilisateur_banni_' + index">
							<button type="button" class="bannir" :disabled="disabled" :title="$t('autoriserParticipant')" :aria-label="$t('autoriserParticipant')" @click="autoriser(utilisateur.identifiant)"><i class="material-icons" aria-hidden="true">check_circle</i></button>
							<span class="avatar"><img :src="$urlAvatar(utilisateur.avatar)" :alt="'avatar' + index"></span>
							<span class="nom">{{ utilisateur.nom }}</span>
						</div>
					</div>
				</div>
			</div>

			<footer>
				<div class="section">
					<button type="button" class="bouton" :disabled="disabled" @click="lancer">{{ $t('lancer') }}</button>
				</div>
			</footer>
		</div>

		<div id="salle" v-else-if="statut === 'ferme'">
			<header>
				<div id="conteneur-header">
					<a id="logo" :href="hote" :title="$t('accueil')" :aria-label="$t('accueil')" />

					<div id="titre">
						<span class="titre">{{ titre }}</span>
					</div>

					<div id="boutons">
						<button type="button" class="langues" :disabled="disabled" :title="$t('modifierLangue')" :aria-label="$t('modifierLangue')" @click="afficherModaleLangues"><i class="material-icons" aria-hidden="true">language</i></button>
					</div>
				</div>
			</header>

			<div id="conteneur" tabindex="-1" class="ascenseur">
				<div class="section">
					<p class="avertissement-suppression" role="status" v-if="suppression > 0">
						<i class="material-icons" aria-hidden="true">schedule</i>
						<span>{{ $t('suppressionDans', { temps: compteARebours }) }} {{ $t('telechargerSiBesoin') }}</span>
					</p>
					<div class="informations">
						<span>{{ $t('telechargerResultats') }}</span>
						<button type="button" class="icone" :disabled="disabled" :title="$t('telecharger')" :aria-label="$t('telecharger')" @click="exporter"><i class="material-icons" aria-hidden="true">get_app</i></button>
					</div>
				</div>

				<div class="section" v-if="modeGroupes">
					<h3>{{ $t('listeGroupes') }}</h3>
					<div class="utilisateurs" v-if="groupesClasses.length > 0">
						<div class="utilisateur groupe" v-for="groupe in groupesClasses" :key="'groupe_ferme_' + groupe.identifiant">
							<span class="entete-groupe">
								<span class="icone-groupe" :style="{ backgroundColor: definirCouleurGroupe(groupe.nom) }" aria-hidden="true"><i class="material-icons">groups</i></span>
								<span class="nom-groupe">{{ groupe.nom }}</span>
							</span>
							<ul class="membres-groupe" v-if="groupe.membres.length > 0">
								<li class="membre" v-for="membre in groupe.membres" :key="'membre_ferme_' + groupe.identifiant + '_' + membre">
									<span class="avatar-membre"><img :src="$urlAvatar(definirInfosParticipant(membre).avatar)" alt="" v-if="definirInfosParticipant(membre).avatar !== ''"></span>
									<span class="nom-membre">{{ definirInfosParticipant(membre).nom }}</span>
								</li>
							</ul>
							<span class="membres-groupe vide" v-else>{{ $t('aucunMembre') }}</span>
							<span class="score">{{ groupe.score }}</span>
						</div>
					</div>
					<span class="vide" v-else>{{ $t('aucunGroupe') }}</span>
				</div>

				<div class="section">
					<h3>{{ $t('listeParticipants') }}</h3>
					<div class="utilisateurs" v-if="donneesUtilisateurs.length > 0">
						<div class="utilisateur" :class="{'banni': utilisateur.banni}" v-for="(utilisateur, index) in donneesUtilisateurs" :key="'utilisateur_' + index">
							<span class="avatar"><img :src="$urlAvatar(utilisateur.avatar)" :alt="'avatar' + index"></span>
							<span class="nom">{{ utilisateur.nom }}</span>
							<span class="score" v-if="!modeGroupes">{{ utilisateur.score }}</span>
						</div>
					</div>
					<span class="vide" v-else>{{ $t('aucunParticipant') }}</span>
				</div>
			</div>
		</div>

		<div id="salle" v-else>
			<header>
				<div id="conteneur-header">
					<a id="logo" :href="hote" :title="$t('accueil')" :aria-label="$t('accueil')" />

					<div id="titre">
						<span class="titre">{{ titre }}</span>
						<button type="button" id="copier" class="icone" :disabled="disabled" :title="$t('copierLien')" :aria-label="$t('copierLien')"><i class="material-icons" aria-hidden="true">content_copy</i></button>
						<button type="button" id="afficher" class="icone" :disabled="disabled" :title="$t('afficherCodeQR')" :aria-label="$t('afficherCodeQR')" @click="afficherCodeQR"><i class="material-icons" aria-hidden="true">qr_code</i></button>
					</div>

					<div id="boutons">
						<span class="erreur-horloge" v-if="nerdView" :title="$t('erreurHorloge')">{{ $t('erreurHorlogeCourte', { ms: erreurHorloge }) }}</span>
						<button type="button" id="conteneur-fx" :disabled="disabled" :title="audioActive ? $t('desactiverBruitages') : $t('activerBruitages')" :aria-label="audioActive ? $t('desactiverBruitages') : $t('activerBruitages')" @click="gererBruitages" v-if="options.sonBuzzer !== 'aucun'"><i class="material-icons" aria-hidden="true">{{ audioActive ? 'volume_off' : 'volume_up' }}</i></button>
						<button type="button" class="recharger" :disabled="disabled" :title="$t('rechargerDonnees')" :aria-label="$t('rechargerDonnees')" @click="rechargerDonnees('notification')"><i class="material-icons" aria-hidden="true">sync</i></button>
						<button type="button" class="langues" :disabled="disabled" :title="$t('modifierLangue')" :aria-label="$t('modifierLangue')" @click="afficherModaleLangues"><i class="material-icons" aria-hidden="true">language</i></button>
					</div>
				</div>
			</header>

			<div id="conteneur" tabindex="-1" class="ascenseur avec-footer" :class="{ 'avec-nerd-view': nerdView }">
				<Groupes v-if="indexQuestion === -1" :definir-couleur-groupe="definirCouleurGroupe" :mode-groupes="modeGroupes" :groupes="groupes" :participants="participantsAvecNom" :utilisateurs="donnees.utilisateurs || []" :disabled="disabled" @modifier="modifierGroupes" />

				<div class="section">
					<template v-if="modeGroupes && indexQuestion > -1">
						<h3>{{ $t('listeGroupes') }}</h3>
						<div class="utilisateurs" v-if="groupesAffiches.length > 0">
							<div class="utilisateur groupe" :class="{'desactive': statutQuestion === 'reponses' && reponses[indexQuestion].includes(groupe.identifiant)}" v-for="groupe in groupesAffiches" :key="'groupe_' + groupe.identifiant">
								<span class="entete-groupe">
									<span class="icone-groupe" :style="{ backgroundColor: definirCouleurGroupe(groupe.nom) }" aria-hidden="true"><i class="material-icons">groups</i></span>
									<span class="nom-groupe">{{ groupe.nom }}</span>
									<button type="button" class="modifier-groupe" :disabled="disabled" :title="$t('modifierNomGroupe')" :aria-label="$t('modifierNomGroupe') + ' ' + groupe.nom" @click="afficherModaleNomGroupe(groupe)"><i class="material-icons" aria-hidden="true">edit</i></button>
								</span>
								<ul class="membres-groupe" v-if="groupe.membres.length > 0">
									<li class="membre" v-for="membre in groupe.membres" :key="'membre_' + groupe.identifiant + '_' + membre">
										<span class="avatar-membre"><img :src="$urlAvatar(definirInfosParticipant(membre).avatar)" alt="" v-if="definirInfosParticipant(membre).avatar !== ''"></span>
										<span class="nom-membre">{{ definirInfosParticipant(membre).nom }}</span>
										<button type="button" class="bannir" :disabled="disabled" :title="$t('bannirParticipant')" :aria-label="$t('bannirParticipant') + ' ' + definirInfosParticipant(membre).nom" @click="bannir(membre)"><i class="material-icons" aria-hidden="true">block</i></button>
									</li>
								</ul>
								<span class="membres-groupe vide" v-else>{{ $t('aucunMembre') }}</span>
								<span class="score">
									<button type="button" :disabled="disabled" :title="$t('modifierScore')" :aria-label="$t('modifierScore') + ' ' + groupe.nom" @click="afficherModifierScore(groupe.identifiant)">{{ groupe.score }}</button>
									<button type="button" class="modifier" :disabled="disabled" :title="$t('modifierScore')" :aria-label="$t('modifierScore') + ' ' + groupe.nom" @click="afficherModifierScore(groupe.identifiant)"><i class="material-icons" aria-hidden="true">edit</i></button>
								</span>
							</div>
						</div>
						<span class="vide" v-else>{{ $t('aucunGroupe') }}</span>
						<h3 v-if="participantsNonAffectes.length > 0">{{ $t('participantsNonAffectes') }}</h3>
						<div class="utilisateurs" v-if="participantsNonAffectes.length > 0">
							<div class="utilisateur" v-for="(utilisateur, index) in participantsNonAffectes" :key="'utilisateur_non_affecte_' + utilisateur.identifiant">
								<button type="button" class="bannir" :disabled="disabled" :title="$t('bannirParticipant')" :aria-label="$t('bannirParticipant')" @click="bannir(utilisateur.identifiant)"><i class="material-icons" aria-hidden="true">block</i></button>
								<span class="avatar"><img :src="$urlAvatar(utilisateur.avatar)" :alt="'avatar' + index"></span>
								<span class="nom">{{ utilisateur.nom }}</span>
								<select class="affecter-groupe" value="" :aria-label="$t('groupeDe', { nom: utilisateur.nom })" :disabled="disabled || groupes.length === 0" @change="affecterParticipant(utilisateur.identifiant, $event)">
									<option value="">{{ $t('nonAffecte') }}</option>
									<option v-for="groupe in groupes" :value="groupe.identifiant" :key="'affecter_' + utilisateur.identifiant + '_' + groupe.identifiant">{{ groupe.nom }}</option>
								</select>
							</div>
						</div>
					</template>
					<template v-else>
						<h3>{{ $t('listeParticipants') }}</h3>
						<div class="utilisateurs" v-if="utilisateursConnectes.length > 0 && !classement">
							<div class="utilisateur" :class="{'desactive': statutQuestion === 'reponses' && reponses[indexQuestion].includes(utilisateur.identifiant)}" v-for="(utilisateur, index) in utilisateursConnectes" :key="'utilisateur_connecte_' + index">
								<button type="button" class="bannir" :disabled="disabled" :title="$t('bannirParticipant')" :aria-label="$t('bannirParticipant')" @click="bannir(utilisateur.identifiant)"><i class="material-icons" aria-hidden="true">block</i></button>
								<span class="avatar"><img :src="$urlAvatar(utilisateur.avatar)" :alt="'avatar' + index"></span>
								<span class="nom">{{ utilisateur.nom }}</span>
								<span class="score">
									<button type="button" :disabled="disabled" :title="$t('modifierScore')" :aria-label="$t('modifierScore')" @click="afficherModifierScore(utilisateur.identifiant)">{{ definirScore(utilisateur.identifiant) }}</button>
									<button type="button" class="modifier" :disabled="disabled" :title="$t('modifierScore')" :aria-label="$t('modifierScore')" @click="afficherModifierScore(utilisateur.identifiant)"><i class="material-icons" aria-hidden="true">edit</i></button>
								</span>
							</div>
						</div>
						<div class="utilisateurs" v-else-if="utilisateursClasses.length > 0 && classement">
							<div class="utilisateur" :class="{'desactive': statutQuestion === 'reponses' && reponses[indexQuestion].includes(utilisateur.identifiant)}" v-for="(utilisateur, index) in utilisateursClasses" :key="'utilisateur_connecte_' + index">
								<button type="button" class="bannir" :disabled="disabled" :title="$t('bannirParticipant')" :aria-label="$t('bannirParticipant')" @click="bannir(utilisateur.identifiant)"><i class="material-icons" aria-hidden="true">block</i></button>
								<span class="avatar"><img :src="$urlAvatar(utilisateur.avatar)" :alt="'avatar' + index"></span>
								<span class="nom">{{ utilisateur.nom }}</span>
								<span class="score">
									<button type="button" :disabled="disabled" :title="$t('modifierScore')" :aria-label="$t('modifierScore')" @click="afficherModifierScore(utilisateur.identifiant)">{{ utilisateur.score }}</button>
									<button type="button" class="modifier" :disabled="disabled" :title="$t('modifierScore')" :aria-label="$t('modifierScore')" @click="afficherModifierScore(utilisateur.identifiant)"><i class="material-icons" aria-hidden="true">edit</i></button>
								</span>
							</div>
						</div>
						<span class="vide" v-else>{{ $t('aucunParticipant') }}</span>
					</template>
					<h3 class="bannis" v-if="utilisateursBannis.length > 0">
						<span>{{ $t('listeParticipantsBannis') }}</span>
						<button type="button" class="afficher-bannis" :disabled="disabled" :title="$t('masquerListe')" :aria-label="$t('masquerListe')" @click="utilisateursBannisVisibles = !utilisateursBannisVisibles" v-if="utilisateursBannisVisibles"><i class="material-icons" aria-hidden="true">unfold_less</i></button>
						<button type="button" class="afficher-bannis" :disabled="disabled" :title="$t('afficherListe')" :aria-label="$t('afficherListe')" @click="utilisateursBannisVisibles = !utilisateursBannisVisibles" v-else><i class="material-icons" aria-hidden="true">unfold_more</i></button>
					</h3>
					<div class="utilisateurs" v-if="utilisateursBannis.length > 0 && utilisateursBannisVisibles">
						<div class="utilisateur banni" v-for="(utilisateur, index) in utilisateursBannis" :key="'utilisateur_banni_' + index">
							<button type="button" class="bannir" :disabled="disabled" :title="$t('autoriserParticipant')" :aria-label="$t('autoriserParticipant')" @click="autoriser(utilisateur.identifiant)"><i class="material-icons" aria-hidden="true">check_circle</i></button>
							<span class="avatar"><img :src="$urlAvatar(utilisateur.avatar)" :alt="'avatar' + index"></span>
							<span class="nom">{{ utilisateur.nom }}</span>
							<span class="score" v-if="!modeGroupes">{{ definirScore(utilisateur.identifiant) }}</span>
						</div>
					</div>
				</div>

				<NerdView v-if="nerdView" :salle="salle" :identifiant="identifiant" :animateur="true" :statut-question="statutQuestion" :nom-de="nomPourNerdView" />
			</div>

			<footer>
				<div class="section">
					<button type="button" class="nerd-view" :class="{ active: nerdView }" :aria-pressed="nerdView ? 'true' : 'false'" :title="nerdView ? $t('desactiverNerdView') : $t('activerNerdView')" @click="basculerNerdView">{{ $t('nerdView') }}</button>
					<button type="button" class="bouton icone active" :disabled="disabled" :title="$t('desactiverClassementParScore')" :aria-label="$t('desactiverClassementParScore')" @click="classer" v-if="classement"><i class="material-icons" aria-hidden="true">equalizer</i></button>
					<button type="button" class="bouton icone" :disabled="disabled" :title="$t('classerParScore')" :aria-label="$t('classerParScore')" @click="classer" v-else><i class="material-icons" aria-hidden="true">equalizer</i></button>
					<button type="button" class="bouton" :disabled="disabled" @click="modifierIndexQuestion">{{ $t('nouvelleQuestion') }}</button>
					<button type="button" class="bouton secondaire" :disabled="disabled" @click="afficherModaleConfirmation">{{ $t('fermer') }}</button>
				</div>
			</footer>
		</div>

		<div class="conteneur-modale" v-if="modale === 'titre'">
			<div id="modale-titre" class="modale" role="dialog" aria-modal="true" :aria-label="$t('modifierTitre')">
				<header>
					<h2 class="titre">{{ $t('modifierTitre') }}</h2>
					<button type="button" class="fermer" :disabled="disabledModale" :title="$t('fermer')" :aria-label="$t('fermer')" @click="fermerModale"><i class="material-icons" aria-hidden="true">close</i></button>
				</header>
				<div class="conteneur">
					<div class="contenu">
						<label for="champ-titre">{{ $t('titre') }}</label>
						<input id="champ-titre" type="text" :value="titre" @keydown.enter="modifierTitre" :disabled="disabledModale">
						<div class="actions">
							<button type="button" class="bouton" :disabled="disabledModale" @click="modifierTitre">{{ $t('valider') }}</button>
						</div>
					</div>
				</div>
			</div>
		</div>

		<div class="conteneur-modale" v-else-if="modale === 'langues'">
			<div id="modale-langues" class="modale" role="dialog" aria-modal="true" :aria-label="$t('langue')">
				<header>
					<h2 class="titre">{{ $t('langue') }}</h2>
					<button type="button" class="fermer" :disabled="disabledModale" :title="$t('fermer')" :aria-label="$t('fermer')" @click="fermerModale"><i class="material-icons" aria-hidden="true">close</i></button>
				</header>
				<div class="conteneur">
					<div class="contenu">
						<button v-for="element in langues" :key="'langue_' + element" type="button" :disabled="disabledModale" :title="nomsLangues[element]" :aria-label="element.toUpperCase() + ', ' + nomsLangues[element]" :lang="element" :aria-pressed="langue === element ? 'true' : 'false'" :class="{'selectionne': langue === element}" @click="modifierLangue(element)">{{ element.toUpperCase() }}</button>
					</div>
				</div>
			</div>
		</div>

		<div class="conteneur-modale" v-else-if="modale === 'question'">
			<div id="modale-question" class="modale" role="dialog" aria-modal="true" aria-labelledby="titre-question-animateur">
				<div class="conteneur">
					<div class="contenu">
						<span id="titre-question-animateur" class="question">{{ $t('question') }} {{ indexQuestion + 1 }}</span>
						<span class="icone" aria-hidden="true"><i class="material-icons" aria-hidden="true">chat_bubble_outline</i></span>
						<div class="actions">
							<button type="button" class="bouton" :disabled="disabledModale" @click="ouvrirReponses">{{ $t('cestParti') }}</button>
						</div>
					</div>
				</div>
			</div>
		</div>

		<div class="conteneur-modale" v-else-if="modale === 'utilisateur'">
			<div id="modale-utilisateur" class="modale" role="dialog" aria-modal="true" aria-labelledby="nom-utilisateur-modale">
				<div class="conteneur">
					<div class="contenu">
						<div class="avatar">
							<img :src="$urlAvatar(definirAvatar())" alt="">
						</div>
						<div id="nom-utilisateur-modale" class="nom">
							{{ definirNom() }}
						</div>
						<div class="nom-groupe" v-if="modeGroupes">
							<span class="icone-groupe" :style="{ backgroundColor: definirCouleurGroupe(definirNomGroupe(premiereReponse)) }" aria-hidden="true"><i class="material-icons">groups</i></span>
							<span>{{ definirNomGroupe(premiereReponse) }}</span>
						</div>
						<div class="chrono" v-if="ordreBuzz.length > 0">
							<p class="marge" :class="{ serre: appelSerre(ordreBuzz) }">
								<span>{{ $t('tempsReaction', { temps: formaterSecondes(ordreBuzz[0].temps) }) }}<span class="brut" v-if="nerdView"> ({{ ordreBuzz[0].temps }} ms)</span></span>
								<span v-if="ordreBuzz.length > 1"> · {{ $t('avanceSur', { ecart: formaterSecondes(ordreBuzz[1].ecart), nom: nomDansOrdre(ordreBuzz[1]) }) }}</span>
								<span v-else> · {{ $t('seulBuzz') }}</span>
								<strong v-if="appelSerre(ordreBuzz)"> · {{ $t('appelSerre') }}</strong>
							</p>
							<ol class="ordre-buzz" v-if="ordreBuzz.length > 1" :aria-label="$t('ordreBuzz')">
								<li v-for="(entree, index) in ordreBuzz" :key="'ordre_' + entree.identifiant">
									<span class="rang">{{ index + 1 }}</span>
									<span class="qui">{{ nomDansOrdre(entree) }}</span>
									<span class="drapeaux">
										<span v-if="entree.tardif" :title="$t('ouvertureTardiveAide')">{{ $t('ouvertureTardive') }}</span>
										<span v-if="entree.instable" :title="$t('connexionInstableAide')">{{ $t('connexionInstable') }}</span>
									</span>
									<span class="temps">{{ index === 0 ? formaterSecondes(entree.temps) + ' s' : '+' + formaterSecondes(entree.ecart) + ' s' }}<span class="brut" v-if="nerdView"> ({{ index === 0 ? entree.temps : '+' + entree.ecart }} ms)</span></span>
								</li>
							</ol>
						</div>
						<div class="texte" v-if="options.reponses === 'ecrites'">
							<label for="texte">{{ $t('reponse') }}</label>
							<span v-if="texte === ''">{{ $t('attenteTexte') }}</span>
							<span v-else v-html="texteAssaini" />
						</div>
						<div class="points">
							<label for="points">{{ $t('pointsBonneReponse') }}</label>
							<input id="points" type="number" v-model="points" :disabled="disabledModale">
						</div>
						<div class="points" v-if="options.pointsRetranchesActives">
							<label for="points-retranches">{{ $t('pointsMauvaiseReponse') }}</label>
							<input id="points-retranches" type="number" v-model="pointsRetranches" :disabled="disabledModale">
						</div>
						<div class="actions">
							<button type="button" class="bouton" :disabled="disabledModale" @click="valider('mauvaise-reponse')" v-if="options.pointsRetranchesActives">{{ $t('mauvaiseReponse') }}</button>
							<button type="button" class="bouton" :disabled="disabledModale" @click="annuler" v-else>{{ $t('mauvaiseReponse') }}</button>
							<button type="button" class="bouton" :disabled="disabledModale" @click="valider('bonne-reponse')">{{ $t('bonneReponse') }}</button>
						</div>
					</div>
				</div>
			</div>
		</div>

		<div class="conteneur-modale" v-else-if="modale === 'score'">
			<div id="modale-score" class="modale" role="dialog" aria-modal="true" :aria-label="$t('modifierScore')">
				<header>
					<h2 class="titre">{{ $t('modifierScore') }}</h2>
					<button type="button" class="fermer" :disabled="disabledModale" :title="$t('fermer')" :aria-label="$t('fermer')" @click="fermerModale"><i class="material-icons" aria-hidden="true">close</i></button>
				</header>
				<div class="conteneur">
					<div class="contenu">
						<input type="number" :aria-label="$t('modifierScore')" v-model="donneesScore.score" @keydown.enter="modifierScore" :disabled="disabledModale">
						<div class="actions">
							<button type="button" class="bouton" :disabled="disabledModale" @click="modifierScore">{{ $t('modifier') }}</button>
						</div>
					</div>
				</div>
			</div>
		</div>

		<div class="conteneur-modale" v-else-if="modale === 'nom-groupe'">
			<div id="modale-nom-groupe" class="modale" role="dialog" aria-modal="true" :aria-label="$t('modifierNomGroupe')">
				<header>
					<h2 class="titre">{{ $t('modifierNomGroupe') }}</h2>
					<button type="button" class="fermer" :disabled="disabledModale" :title="$t('fermer')" :aria-label="$t('fermer')" @click="fermerModale"><i class="material-icons" aria-hidden="true">close</i></button>
				</header>
				<div class="conteneur">
					<div class="contenu">
						<label for="champ-nom-groupe">{{ $t('nomGroupe') }}</label>
						<input id="champ-nom-groupe" type="text" :value="donneesGroupe.nom" maxlength="50" @keydown.enter="modifierNomGroupe" :disabled="disabledModale">
						<div class="actions">
							<button type="button" class="bouton" :disabled="disabledModale" @click="modifierNomGroupe">{{ $t('valider') }}</button>
						</div>
					</div>
				</div>
			</div>
		</div>

		<div class="conteneur-modale" v-else-if="modale === 'code-qr'">
			<div id="modale-codeqr" class="modale" role="dialog" aria-modal="true" :aria-label="$t('codeQR')">
				<header>
					<h2 class="titre">{{ $t('codeQR') }}</h2>
					<button type="button" class="fermer" :disabled="disabledModale" :title="$t('fermer')" :aria-label="$t('fermer')" @click="fermerModale"><i class="material-icons" aria-hidden="true">close</i></button>
				</header>
				<div class="conteneur">
					<div class="contenu">
						<div id="qr" />
					</div>
				</div>
			</div>
		</div>

		<div class="conteneur-modale" v-else-if="modale === 'confirmation'">
			<div id="modale-confirmation" class="modale" role="alertdialog" aria-modal="true" aria-labelledby="texte-confirmation-salle">
				<div class="conteneur">
					<div class="contenu">
						<p id="texte-confirmation-salle" v-html="$t('confirmationFermerSalle')" />
						<div class="actions">
							<button type="button" class="bouton" :disabled="disabledModale" @click="fermerModale">{{ $t('non') }}</button>
							<button type="button" class="bouton" :disabled="disabledModale" @click="fermer">{{ $t('oui') }}</button>
						</div>
					</div>
				</div>
			</div>
		</div>

		<Notification :notification="notification" @fermer="notification = ''" />

		<Message :message="message" @elementPrecedent="definirElementPrecedent" @fermer="fermerMessage" v-if="message !== ''" />

		<Chargement :chargement="chargement" />

		<ChargementPage :chargement="chargementPage" />
	</div>
</template>

<script>
import DOMPurify from 'dompurify'
import ClipboardJS from 'clipboard'
import fileSaver from 'file-saver'
const { saveAs } = fileSaver
import ChargementPage from '#root/components/chargement-page.vue'
import Chargement from '#root/components/chargement.vue'
import Message from '#root/components/message.vue'
import Notification from '#root/components/notification.vue'
import Groupes from '#root/components/groupes.vue'
import NerdView from '#root/components/nerd-view.vue'
import { maintenant, incertitude, abonnerHorloge } from '#root/renderer/horloge.js'
import { executerFlash, preparerAudio } from '#root/renderer/essais.js'
import { lireNerdView, ecrireNerdView } from '#root/renderer/nerd-view.js'
import { prochaineOuverture, fenetreCollecte, buzzPlausible, classerBuzzs, appelSerre, formaterSecondes } from '#root/renderer/buzz.js'
import { supprimerSalleExpiree, formaterCompteARebours } from '#root/renderer/nettoyage.js'

function genererCouleurGroupe (nom) {
	const texte = String(nom || '').trim()
	const correspondance = texte.match(/^(.*?)(\d{1,6})$/)
	let empreinte = 0x811c9dc5
	for (const caractere of (correspondance ? correspondance[1].trim() : texte)) {
		empreinte ^= caractere.codePointAt(0)
		empreinte = Math.imul(empreinte, 0x01000193)
	}
	empreinte ^= empreinte >>> 16
	empreinte = Math.imul(empreinte, 0x85ebca6b)
	empreinte ^= empreinte >>> 13
	empreinte = Math.imul(empreinte, 0xc2b2ae35)
	empreinte ^= empreinte >>> 16
	let teinte = (empreinte >>> 0) % 360
	if (correspondance) {
		teinte = (teinte + parseInt(correspondance[2], 10) * 137.508) % 360
	}
	return 'hsl(' + Math.round(teinte) % 360 + ', 60%, 35%)'
}

export default {
	name: 'BuzzItCreer',
	components: {
		ChargementPage,
		Chargement,
		Message,
		Notification,
		Groupes,
		NerdView
	},
	data () {
		return {
			annonce: '',
			chronoAnnonce: '',
			chargementPage: true,
			chargement: false,
			message: '',
			notification: '',
			mobile: false,
			modale: '',
			utilisateurs: [],
			options: {
				reponses: 'orales',
				buzzer: 'immediate',
				points: 1000,
				pointsRetranchesActives: false,
				pointsRetranches: 500,
				scoreNegatif: false,
				sonBuzzer: 'classique',
				sonBonneReponse: 'defaut',
				sonMauvaiseReponse: 'defaut'
			},
			sons: {
				sonBuzzer: ['classique', 'sonnette', 'bip', 'jeu', 'klaxon', 'arcade', 'gong', 'sifflet', 'laser', 'piece', 'alarme', 'xylophone', 'aucun'],
				sonBonneReponse: ['defaut', 'carillon', 'fanfare', 'ding', 'victoire', 'aucun'],
				sonMauvaiseReponse: ['defaut', 'trombone', 'buzz', 'bip', 'erreur', 'aucun']
			},
			audio: null,
			audioActive: true,
			modeGroupes: false,
			groupes: [],
			repondant: '',
			indexQuestion: -1,
			statutQuestion: '',
			premiereReponse: '',
			ouverture: 0,
			suppression: Number(this.$pageContext.pageProps.suppression) || 0,
			instant: 0,
			chronoSuppression: null,
			suppressionLancee: false,
			buzzs: [],
			chronoCollecte: null,
			ordreBuzz: [],
			nerdView: lireNerdView(),
			erreurHorloge: incertitude(),
			points: 1000,
			pointsRetranches: 500,
			reponses: [],
			resultats: [],
			textes: [],
			texte: '',
			classement: false,
			donneesScore: {},
			donneesGroupe: {},
			clipboard: null,
			codeqr: null,
			domaine: '',
			donneesUtilisateurs: [],
			utilisateursBannisVisibles: true,
			elementPrecedent: null,
			hote: this.$pageContext.pageProps.hote,
			identifiant: this.$pageContext.pageProps.identifiant,
			nom: this.$pageContext.pageProps.nom,
			avatar: this.$pageContext.pageProps.avatar,
			role: this.$pageContext.pageProps.role,
			salles: this.$pageContext.pageProps.salles,
			langues: this.$pageContext.pageProps.langues,
			nomsLangues: { fr: 'Français', es: 'Español', it: 'Italiano', eu: 'Euskaraz', de: 'Deutsch', en: 'English' },
			langue: this.$pageContext.pageProps.langue,
			salle: this.$pageContext.pageProps.salle,
			titre: this.$pageContext.pageProps.titre,
			statut: this.$pageContext.pageProps.statut,
			donnees: this.$pageContext.pageProps.donnees
		}
	},
	computed: {
		disabled () {
			return this.modale === '' && this.message === '' ? false : true
		},
		disabledModale () {
			return this.message === '' ? false : true
		},
		utilisateursConnectes () {
			const utilisateurs = []
			this.utilisateurs.forEach((utilisateur) => {
				if (utilisateur.connecte && !utilisateur.banni) {
					utilisateurs.push(utilisateur)
				}
			})
			return utilisateurs
		},
		utilisateursBannis () {
			const utilisateurs = []
			this.utilisateurs.forEach((utilisateur) => {
				if (utilisateur.connecte && utilisateur.banni) {
					utilisateurs.push(utilisateur)
				}
			})
			return utilisateurs
		},
		participantsAvecNom () {
			return this.utilisateursConnectes.filter((utilisateur) => utilisateur.nom !== '')
		},
		participantsNonAffectes () {
			const membres = this.groupes.flatMap((groupe) => groupe.membres)
			return this.participantsAvecNom.filter((utilisateur) => !membres.includes(utilisateur.identifiant))
		},
		groupesClasses () {
			const groupes = this.groupes.map((groupe) => ({ ...groupe, score: this.definirScore(groupe.identifiant) }))
			groupes.sort((a, b) => b.score - a.score)
			return groupes
		},
		groupesAffiches () {
			if (this.classement) return this.groupesClasses
			return this.groupes.map((groupe) => ({ ...groupe, score: this.definirScore(groupe.identifiant) }))
		},
		compteARebours () {
			return formaterCompteARebours(this.suppression - this.instant)
		},
		identifiantRepondant () {
			return this.modeGroupes ? this.repondant : this.premiereReponse
		},
		texteAssaini () {
			if (typeof window === 'undefined') return ''
			return DOMPurify.sanitize(this.texte, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] })
		},
		utilisateursClasses () {
			let utilisateurs = JSON.parse(JSON.stringify(this.utilisateurs))
			utilisateurs.forEach((utilisateur, indexUtilisateur) => {
				let score = 0
				this.resultats.forEach((question) => {
					question.forEach((u) => {
						if (u.identifiant === utilisateur.identifiant) {
							score = score + u.points
						}
					})
				})
				if (this.donnees.bonus.map((e) => e.identifiant).includes(utilisateur.identifiant) === true) {
					this.donnees.bonus.forEach((bonus) => {
						if (bonus.identifiant === utilisateur.identifiant) {
							score = score + bonus.points
						}
					})
				}
				utilisateurs[indexUtilisateur].score = score
			})
			utilisateurs.forEach((utilisateur, indexUtilisateur) => {
				if (!utilisateur.score) {
					utilisateurs[indexUtilisateur].score = 0
				}
			})
			utilisateurs = utilisateurs.filter((utilisateur) => !utilisateur.banni)
			utilisateurs.sort((a, b) => b.score - a.score)
			return utilisateurs
		}
	},
	watch: {
		statut (statut) {
			if (statut === 'ferme') {
				this.definirDonneesUtilisateurs()
			}
		}
	},
	created () {
		const params = this.$pageContext.pageProps.params
		const langueNav = navigator.language.substring(0, 2)
		const langueParam = params.lang
		if (langueParam && langueParam !== '' && this.langues.includes(langueParam) === true) {
			this.langue = langueParam
			localStorage.setItem('buzzit_lang', langueParam)
		} else if (!langueParam && langueNav !== '' && this.langues.includes(langueNav) === true) {
			this.langue = langueNav
		} 
		if (localStorage.getItem('buzzit_lang')) {
			this.langue = localStorage.getItem('buzzit_lang')
		}
		this.$i18n.locale = this.langue
		if (this.langue !== this.$pageContext.pageProps.langue) {
			this.$socket.emit('modifierlangue', this.langue)
		}

		this.ecouterSocket()

		if (this.role === 'animateur' && this.salles.includes(this.salle)) {
			this.$socket.emit('connexion', { salle: this.salle, identifiant: this.identifiant, nom: this.nom, avatar: '' })
		}

		this.indexQuestion = parseInt(this.donnees.indexQuestion)
		this.statutQuestion = this.donnees.statutQuestion
		if (this.statutQuestion === 'question') {
			this.modale = 'question'
			this.$nextTick(() => {
				document.querySelector('#modale-question .bouton')?.focus()
			})
		}
		this.premiereReponse = this.donnees.premiereReponse
		this.ouverture = Number(this.donnees.ouverture) || 0
		this.ordreBuzz = Array.isArray(this.donnees.ordreBuzz) ? this.donnees.ordreBuzz : []
		this.definirGroupes(this.donnees)
		if (this.donnees.hasOwnProperty('options')) {
			this.options = this.donnees.options
			if (this.donnees.options.hasOwnProperty('points')) {
				this.points = this.donnees.options.points
			}
			if (this.donnees.options.hasOwnProperty('pointsRetranches')) {
				this.pointsRetranches = this.donnees.options.pointsRetranches
			}
			if (!this.options.hasOwnProperty('points')) {
				this.options.points = 1000
			}
			if (!this.options.hasOwnProperty('pointsRetranches')) {
				this.options.pointsRetranches = 500
			}
			if (!this.options.hasOwnProperty('pointsRetranchesActives')) {
				this.options.pointsRetranchesActives = false
			}
			if (!this.options.hasOwnProperty('scoreNegatif')) {
				this.options.scoreNegatif = false
			}
			if (!this.sons.sonBuzzer.includes(this.options.sonBuzzer)) {
				this.options.sonBuzzer = 'classique'
			}
			if (!this.sons.sonBonneReponse.includes(this.options.sonBonneReponse)) {
				this.options.sonBonneReponse = 'defaut'
			}
			if (!this.sons.sonMauvaiseReponse.includes(this.options.sonMauvaiseReponse)) {
				this.options.sonMauvaiseReponse = 'defaut'
			}
		}
		if (localStorage.getItem('buzzit_bruitages') === 'desactives') {
			this.audioActive = false
		}
		if (this.donnees.hasOwnProperty('textes')) {
			this.textes = this.donnees.textes
		}
		if (this.statutQuestion === 'reponses' && this.premiereReponse !== '') {
			this.modale = 'utilisateur'
			if (this.options.reponses === 'ecrites' && this.textes[this.indexQuestion] && this.textes[this.indexQuestion].length > 0) {
				for (let i = 0; i < this.textes[this.indexQuestion].length; i++) {
					if (this.textes[this.indexQuestion][i].identifiant === this.identifiantRepondant) {
						this.texte = this.textes[this.indexQuestion][i].texte
					}
				}
			}
			this.$nextTick(() => {
				document.querySelector('#points')?.focus()
			})
		}
		this.reponses = this.donnees.reponses
		this.resultats = this.donnees.resultats
		if (this.statut === 'ferme') {
			this.definirDonneesUtilisateurs()
		}
	},
	mounted () {
		document.getElementsByTagName('html')[0].setAttribute('lang', this.langue)
		if (this.statut === 'ferme') {
			if (this.suppression > 0) {
				this.demarrerCompteARebours()
			} else {
				this.$api.post('modifier-statut-salle', { salle: this.salle, statut: 'ferme' }).then((reponse) => {
					this.suppression = Number(reponse.data?.suppression) || 0
					this.demarrerCompteARebours()
				}).catch(() => {})
			}
		}
		this.initialiser()
		this.arreterSuiviHorloge = abonnerHorloge((etat) => {
			this.erreurHorloge = etat.incertitude
		})
		document.addEventListener('pointerdown', preparerAudio, { once: true })
		this.chargementPage = false
		document.addEventListener('keydown', this.gererClavier, false)
		this.mobile = (window.navigator.maxTouchPoints || 'ontouchstart' in document)
		document.addEventListener('visibilitychange', async () => {
			if (this.mobile && !this.chargement && document.visibilityState === 'visible' && this.identifiant !== '' && this.nom !== '' && this.avatar !== '') {
				setTimeout(() => {
					this.rechargerDonnees('')
				}, 200)
			} else if (!this.mobile && !this.chargement && document.visibilityState === 'visible' && this.identifiant !== '' && this.nom !== '' && this.avatar !== '') {
				this.rechargerDonnees('')
			}
		})
	},
	beforeUnmount () {
		clearTimeout(this.chronoAnnonce)
		clearTimeout(this.chronoCollecte)
		clearInterval(this.chronoSuppression)
		this.arreterSuiviHorloge?.()
		this.clipboard?.destroy()
		this.codeqr?.clear()
		document.removeEventListener('keydown', this.gererClavier, false)
	},
	methods: {
		allerAuContenu () {
			document.querySelector('#conteneur')?.focus()
		},
		annoncer (texte) {
			clearTimeout(this.chronoAnnonce)
			this.annonce = ''
			this.chronoAnnonce = setTimeout(() => {
				this.annonce = texte
			}, 150)
		},
		initialiser () {
			const lien = this.hote + '/#/p/' + this.salle
			this.clipboard = new ClipboardJS('#copier', {
				text: () => lien
			})
			this.clipboard.on('success', () => {
				document.querySelector('#copier')?.focus()
				this.notification = this.$t('lienCopie')
			})

			this.domaine = window.location.href.split('/#/c/')[0]
		},
		definirScore (identifiant) {
			let score = 0
			this.resultats.forEach((question) => {
				question.forEach((resultat) => {
					if (resultat.identifiant === identifiant) {
						score = score + resultat.points
					}
				})
			})
			if (this.donnees.bonus.map((e) => e.identifiant).includes(identifiant) === true) {
				this.donnees.bonus.forEach((bonus) => {
					if (bonus.identifiant === identifiant) {
						score = score + bonus.points
					}
				})
			}
			if (this.options.scoreNegatif === false && score < 0) {
				score = 0
			}
			return score
		},
		definirScoreSansBonus (identifiant) {
			let score = 0
			this.resultats.forEach((question) => {
				question.forEach((resultat) => {
					if (resultat.identifiant === identifiant) {
						score = score + resultat.points
					}
				})
			})
			if (this.options.scoreNegatif === false && score < 0) {
				score = 0
			}
			return score
		},
		definirAvatar () {
			const identifiant = this.identifiantRepondant
			let avatar = ''
			this.utilisateurs.forEach((utilisateur) => {
				if (utilisateur.identifiant === identifiant) {
					avatar = utilisateur.avatar
				}
			})
			return avatar
		},
		definirNom () {
			const identifiant = this.identifiantRepondant
			let nom = ''
			this.utilisateurs.forEach((utilisateur) => {
				if (utilisateur.identifiant === identifiant) {
					nom = utilisateur.nom
				}
			})
			return nom
		},
		definirGroupes (donnees) {
			this.modeGroupes = donnees.modeGroupes === true
			this.groupes = Array.isArray(donnees.groupes) ? donnees.groupes.filter((groupe) => groupe && Array.isArray(groupe.membres)) : []
			this.repondant = typeof donnees.repondant === 'string' ? donnees.repondant : ''
		},
		modifierGroupes (donnees) {
			if (this.indexQuestion > -1) return
			this.modeGroupes = donnees.modeGroupes
			this.groupes = donnees.groupes
			this.$socket.emit('groupes', { salle: this.salle, modeGroupes: donnees.modeGroupes, groupes: donnees.groupes })
		},
		afficherModaleNomGroupe (groupe) {
			this.elementPrecedent = (document.activeElement || document.body)
			this.donneesGroupe = { identifiant: groupe.identifiant, nom: groupe.nom }
			this.modale = 'nom-groupe'
			this.$nextTick(() => {
				document.querySelector('#modale-nom-groupe input')?.focus()
			})
		},
		modifierNomGroupe () {
			const nom = document.querySelector('#modale-nom-groupe input').value.trim()
			if (nom !== '' && nom.length <= 50 && nom !== this.donneesGroupe.nom) {
				this.$socket.emit('renommergroupe', { salle: this.salle, groupe: this.donneesGroupe.identifiant, nom: nom })
			}
			this.fermerModale()
			this.donneesGroupe = {}
		},
		affecterParticipant (identifiant, event) {
			const groupe = event.target.value
			event.target.value = ''
			if (groupe === '') return
			this.$socket.emit('affectergroupe', { salle: this.salle, identifiant: identifiant, groupe: groupe })
		},
		definirGroupeParticipant (identifiant) {
			return this.groupes.find((groupe) => groupe.membres.includes(identifiant)) || null
		},
		definirCouleurGroupe (nom) {
			return genererCouleurGroupe(nom)
		},
		definirNomGroupe (identifiant) {
			return this.groupes.find((groupe) => groupe.identifiant === identifiant)?.nom || ''
		},
		definirInfosParticipant (identifiant) {
			const participant = this.utilisateurs.find((utilisateur) => utilisateur.identifiant === identifiant) || (this.donnees.utilisateurs || []).find((utilisateur) => utilisateur.identifiant === identifiant)
			return { nom: participant?.nom || '?', avatar: participant?.avatar || '' }
		},
		definirDonneesUtilisateurs () {
			const utilisateurs = JSON.parse(JSON.stringify(this.donnees.utilisateurs))
			utilisateurs.forEach((utilisateur, indexUtilisateur) => {
				let score = 0
				this.resultats.forEach((question) => {
					question.forEach((u) => {
						if (u.identifiant === utilisateur.identifiant) {
							score = score + u.points
						}
					})
				})
				if (this.donnees.bonus.map((e) => e.identifiant).includes(utilisateur.identifiant) === true) {
					this.donnees.bonus.forEach((bonus) => {
						if (bonus.identifiant === utilisateur.identifiant) {
							score = score + bonus.points
						}
					})
				}
				if (this.options.scoreNegatif === false && score < 0) {
					score = 0
				}
				utilisateurs[indexUtilisateur].score = score
			})
			utilisateurs.forEach((utilisateur, indexUtilisateur) => {
				if (!utilisateur.score) {
					utilisateurs[indexUtilisateur].score = 0
				}
			})
			utilisateurs.sort((a, b) => b.score - a.score)
			this.donneesUtilisateurs = utilisateurs
		},
		afficherCodeQR () {
			this.elementPrecedent = (document.activeElement || document.body)
			this.modale = 'code-qr'
			this.$nextTick(() => {
				const lien = this.hote + '/#/p/' + this.salle
				this.codeqr = new QRCode('qr', {
					text: lien,
					width: 360,
					height: 360,
					colorDark: '#000000',
					colorLight: '#ffffff',
					correctLevel: QRCode.CorrectLevel.H
				})
				document.querySelector('.modale .fermer')?.focus()
			})
		},
		fermerModale () {
			if (this.codeqr) {
				this.codeqr.clear()
				this.codeqr = null
			}
			this.modale = ''
			this.gererFocus()
		},
		fermerMessage () {
			this.message = ''
			this.gererFocus()
		},
		definirElementPrecedent (element) {
			this.elementPrecedent = element
		},
		afficherModaleTitre () {
			this.elementPrecedent = (document.activeElement || document.body)
			this.modale = 'titre'
			this.$nextTick(() => {
				document.querySelector('#modale-titre input')?.focus()
			})
		},
		modifierTitre () {
			const titre = document.querySelector('#modale-titre input').value
			if (titre !== '' && titre !== this.titre) {
				this.fermerModale()
				this.chargement = true
				this.$api.post('modifier-titre-salle', {
					identifiant: this.identifiant,
					salle: this.salle,
					titre: titre
				}).then(() => {
					this.chargement = false
					this.titre = titre
					document.title = titre + ' - BuzzIt'
					this.notification = this.$t('titreModifie')
				}).catch((err) => {
					this.chargement = false
					if (err.response?.data === 'non_autorise') {
						this.message = this.$t('actionNonAutorisee')
					} else {
						this.message = this.$t('erreurCommunicationServeur')
					}
				})
			}
		},
		afficherModaleLangues () {
			this.elementPrecedent = (document.activeElement || document.body)
			this.modale = 'langues'
			this.$nextTick(() => {
				document.querySelector('#modale-langues .fermer')?.focus()
			})
		},
		modifierLangue (langue) {
			if (this.langue !== langue) {
				this.chargement = true
				this.$api.post('modifier-langue', {
					langue: langue
				}).then(() => {
					this.chargement = false
					this.$i18n.locale = langue
					document.getElementsByTagName('html')[0].setAttribute('lang', langue)
					this.langue = langue
					this.notification = this.$t('langueModifiee')
					localStorage.setItem('buzzit_lang', langue)
				}).catch((err) => {
					this.chargement = false
					if (err.response?.data === 'non_autorise') {
						this.message = this.$t('actionNonAutorisee')
					} else {
						this.message = this.$t('erreurCommunicationServeur')
					}
				})
			}
		},
		modifierParametres (type, valeur) {
			this.options[type] = valeur
			if (type === 'points') {
				this.points = valeur
			} else if (type === 'pointsRetranches') {
				this.pointsRetranches = valeur
			}
		},
		cheminSon (type, son) {
			if (!this.sons[type] || !this.sons[type].includes(son) || son === 'aucun') return ''
			if (type === 'sonBonneReponse') {
				return 'fx/vrai-' + son + '.mp3'
			} else if (type === 'sonMauvaiseReponse') {
				return 'fx/faux-' + son + '.mp3'
			}
			return 'fx/buzzer-' + son + '.mp3'
		},
		lireSon (type, son) {
			const chemin = this.cheminSon(type, son)
			if (chemin === '') return
			if (!this.audio) {
				this.audio = new Audio()
			}
			this.audio.pause()
			this.audio.src = chemin
			this.audio.play().catch(() => {})
		},
		gererBruitages () {
			this.audioActive = !this.audioActive
			this.$nextTick(() => {
				document.querySelector('#conteneur-fx')?.focus()
			})
			if (this.audioActive) {
				localStorage.setItem('buzzit_bruitages', 'actives')
			} else {
				localStorage.setItem('buzzit_bruitages', 'desactives')
			}
		},
		lancer () {
			this.chargement = true
			this.$api.post('modifier-statut-salle', {
				identifiant: this.identifiant,
				salle: this.salle,
				statut: 'ouvert'
			}).then(() => {
				this.chargement = false
				this.statut = 'ouvert'
				this.notification = this.$t('salleOuverte')
				this.$socket.emit('salleouverte', { salle: this.salle, titre: this.titre, options: this.options })
				this.$nextTick(() => {
					document.querySelector('footer .bouton:nth-child(2)')?.focus()
				})
			}).catch((err) => {
				this.chargement = false
				if (err.response?.data === 'non_autorise') {
					this.message = this.$t('actionNonAutorisee')
				} else {
					this.message = this.$t('erreurCommunicationServeur')
				}
			})
		},
		modifierIndexQuestion () {
			if (this.modeGroupes && this.indexQuestion === -1 && this.groupes.some((groupe) => groupe.membres.length === 0)) {
				this.message = this.$t('groupesSansMembres')
				return
			}
			if (this.modeGroupes && !this.groupes.some((groupe) => groupe.membres.length > 0)) {
				this.message = this.$t('aucunGroupeAvecMembres')
				return
			}
			this.chargement = true
			this.$socket.emit('question', { salle: this.salle, indexQuestion: this.indexQuestion + 1 })
		},
		ouvrirReponses () {
			this.chargement = true
			// Every buzzer lights up at this Shared-clock moment; the random delay mode moves it unpredictably.
			this.preparerOuverture(prochaineOuverture(maintenant(), this.options.buzzer === 'delai'))
			this.$socket.emit('reponses', { salle: this.salle, ouverture: this.ouverture })
			this.modale = ''
		},
		preparerOuverture (ouverture) {
			clearTimeout(this.chronoCollecte)
			this.chronoCollecte = null
			this.ouverture = ouverture
			this.buzzs = []
			this.ordreBuzz = []
			if (ouverture > 0) this.$socket.enregistrerManche(ouverture, { question: this.indexQuestion })
		},
		// A Buzz arrived: keep it if plausible, and start the Collection window on the first one.
		recevoirBuzz (buzz) {
			if (buzz.salle !== this.salle) return
			// Every buzz is logged for Nerd View's round timelines, whether it counts or not.
			const journal = (statut) => this.$socket.enregistrerBuzz(this.ouverture, { identifiant: buzz.identifiant, repondant: buzz.identifiant, pression: Number(buzz.pression), recu: buzz.recu, tardif: buzz.tardif === true, incertitude: buzz.incertitude }, statut)
			if (this.premiereReponse !== '' || this.statutQuestion !== 'reponses') return journal('apres')
			if ((this.donnees.utilisateursBannis || []).includes(buzz.identifiant)) return
			let identifiantJoueur = buzz.identifiant
			if (this.modeGroupes) {
				const groupe = this.definirGroupeParticipant(buzz.identifiant)
				if (!groupe) return
				identifiantJoueur = groupe.identifiant
			}
			if (this.reponses[this.indexQuestion]?.includes(identifiantJoueur)) return
			const candidat = { identifiant: identifiantJoueur, repondant: buzz.identifiant, pression: Number(buzz.pression), recu: buzz.recu, tardif: buzz.tardif === true, incertitude: Number(buzz.incertitude) || 0 }
			if (!buzzPlausible(candidat, this.ouverture)) return journal('rejete')
			journal('compte')
			this.buzzs.push(candidat)
			if (!this.chronoCollecte) {
				this.chronoCollecte = setTimeout(this.declarerGagnant, fenetreCollecte)
			}
		},
		// End of the Collection window: the earliest Press time wins.
		declarerGagnant () {
			this.chronoCollecte = null
			if (this.premiereReponse !== '' || this.statutQuestion !== 'reponses' || this.buzzs.length === 0) return
			const ordre = classerBuzzs(this.buzzs, this.ouverture)
			this.buzzs = []
			this.ordreBuzz = ordre
			const gagnant = ordre[0]
			this.$socket.enregistrerManche(this.ouverture, { gagnant: gagnant.repondant })
			this.elementPrecedent = (document.activeElement || document.body)
			this.premiereReponse = gagnant.identifiant
			this.repondant = gagnant.repondant
			this.texte = ''
			this.points = this.options.points
			this.pointsRetranches = this.options.pointsRetranches
			this.modale = 'utilisateur'
			if (this.audioActive) {
				this.lireSon('sonBuzzer', this.options.sonBuzzer)
			}
			this.$socket.emit('premierereponse', { salle: this.salle, identifiant: gagnant.identifiant, repondant: gagnant.repondant, indexQuestion: this.indexQuestion, ordre: ordre })
			this.$nextTick(() => {
				document.querySelector('#points')?.focus()
			})
		},
		basculerNerdView () {
			this.nerdView = !this.nerdView
			ecrireNerdView(this.nerdView)
		},
		nomPourNerdView (uid) {
			const nom = this.definirInfosParticipant(uid).nom
			return nom === '?' ? '' : nom
		},
		nomDansOrdre (entree) {
			if (this.modeGroupes) return this.definirNomGroupe(entree.identifiant) + ' (' + this.definirInfosParticipant(entree.repondant).nom + ')'
			return this.definirInfosParticipant(entree.repondant).nom
		},
		formaterSecondes (ms) {
			return formaterSecondes(ms)
		},
		appelSerre (ordre) {
			return appelSerre(ordre)
		},
		afficherModifierScore (identifiant) {
			this.elementPrecedent = (document.activeElement || document.body)
			this.donneesScore.score = this.definirScore(identifiant)
			this.donneesScore.identifiant = identifiant
			this.modale = 'score'
			this.$nextTick(() => {
				document.querySelector('#modale-score input')?.focus()
			})
		},
		modifierScore () {
			this.chargement = true
			const bonus = this.donneesScore.score - this.definirScoreSansBonus(this.donneesScore.identifiant)
			this.$socket.emit('score', { salle: this.salle, identifiant: this.donneesScore.identifiant, bonus: bonus })
			this.fermerModale()
			this.donneesScore = {}
		},
		bannir (identifiant) {
			if (!this.donnees.utilisateursBannis) {
				this.donnees.utilisateursBannis = []
			}
			if (!this.donnees.utilisateursBannis.includes(identifiant)) {
				this.donnees.utilisateursBannis.push(identifiant)
				this.utilisateurs.forEach((utilisateur) => {
					if (utilisateur.identifiant === identifiant) {
						utilisateur.banni = true
					}
				})
				this.$socket.emit('utilisateursbannis', { salle: this.salle, utilisateursBannis: this.donnees.utilisateursBannis, identifiant: identifiant, type: 'banni' })
			}
		},
		autoriser (identifiant) {
			if (this.donnees.utilisateursBannis.includes(identifiant)) {
				const index = this.donnees.utilisateursBannis.indexOf(identifiant)
				this.donnees.utilisateursBannis.splice(index, 1)
				this.utilisateurs.forEach((utilisateur) => {
					if (utilisateur.identifiant === identifiant) {
						utilisateur.banni = false
					}
				})
				this.$socket.emit('utilisateursbannis', { salle: this.salle, utilisateursBannis: this.donnees.utilisateursBannis, identifiant: identifiant, type: 'autorise' })
			}
		},
		classer () {
			this.classement = !this.classement
			if (this.classement === true) {
				this.notification = this.$t('classementScoreActive')
			} else {
				this.notification = this.$t('classementScoreDesactive')
			}
		},
		valider (type) {
			let points = 0
			if (type === 'bonne-reponse' && isNaN(this.points) === false && this.points > 0) {
				points = this.points
			} else if (type === 'mauvaise-reponse' && isNaN(this.pointsRetranches) === false && this.pointsRetranches > 0) {
				points = this.pointsRetranches
			}
			if (points > 0) {
				this.chargement = true
				if (type === 'mauvaise-reponse') {
					points = -points
				}
				const donneesResultat = { salle: this.salle, identifiant: this.premiereReponse, type: type, points: points, indexQuestion: this.indexQuestion }
				if (type === 'mauvaise-reponse') {
					this.preparerOuverture(prochaineOuverture(maintenant(), false))
					donneesResultat.ouverture = this.ouverture
				}
				this.$socket.emit('reponsecomptabilisee', donneesResultat)
				this.modale = ''
				this.premiereReponse = ''
				this.texte = ''
				this.repondant = ''
				this.$nextTick(() => {
					document.querySelector('footer .bouton:nth-child(2)')?.focus()
				})
			}
		},
		annuler () {
			this.chargement = true
			this.preparerOuverture(prochaineOuverture(maintenant(), false))
			this.$socket.emit('reponseannulee', { salle: this.salle, identifiant: this.premiereReponse, ouverture: this.ouverture })
			this.modale = ''
			this.premiereReponse = ''
			this.repondant = ''
			this.texte = ''
			this.$nextTick(() => {
				document.body.focus()
			})
		},
		demarrerCompteARebours () {
			clearInterval(this.chronoSuppression)
			if (!this.suppression) return
			const tic = () => {
				this.instant = maintenant()
				if (this.instant >= this.suppression && !this.suppressionLancee) {
					this.suppressionLancee = true
					clearInterval(this.chronoSuppression)
					// Deleting triggers 'sallesupprimee', which takes the Host home.
					supprimerSalleExpiree(this.salle).catch(() => {
						// Clocks disagree slightly: try again shortly.
						this.suppressionLancee = false
						this.chronoSuppression = setInterval(tic, 2000)
					})
				}
			}
			tic()
			this.chronoSuppression = setInterval(tic, 1000)
		},
		afficherModaleConfirmation () {
			this.elementPrecedent = (document.activeElement || document.body)
			this.modale = 'confirmation'
			this.$nextTick(() => {
				document.querySelector('.modale .bouton')?.focus()
			})
		},
		fermer () {
			this.fermerModale()
			this.chargement = true
			this.$api.post('modifier-statut-salle', {
				identifiant: this.identifiant,
				salle: this.salle,
				statut: 'ferme'
			}).then((reponse) => {
				this.chargement = false
				this.statut = 'ferme'
				this.suppression = Number(reponse.data?.suppression) || 0
				this.notification = this.$t('salleFermee')
				this.$socket.emit('sallefermee', { salle: this.salle, suppression: this.suppression })
				this.demarrerCompteARebours()
			}).catch((err) => {
				this.chargement = false
				if (err.response?.data === 'non_autorise') {
					this.message = this.$t('actionNonAutorisee')
				} else {
					this.message = this.$t('erreurCommunicationServeur')
				}
			})
		},
		formaterCelluleCSV (valeur) {
			let texte = String(valeur ?? '')
			if (/^[=+\-@\t\r]/.test(texte)) {
				texte = '\'' + texte
			}
			return '"' + texte.replace(/"/g, '""') + '"'
		},
		definirPointsMembre (identifiant) {
			let points = 0
			this.resultats.forEach((question) => {
				question.forEach((resultat) => {
					if (resultat.repondant === identifiant) {
						points = points + parseInt(resultat.points)
					}
				})
			})
			return points
		},
		exporterGroupes () {
			let texte = ''
			const totalQuestions = this.resultats.length
			texte += this.formaterCelluleCSV(this.$t('groupe')) + ',' + this.formaterCelluleCSV(this.$t('membres')) + ',' + this.formaterCelluleCSV(this.$t('total')) + ','
			for (let i = 0; i < totalQuestions; i++) {
				texte += this.formaterCelluleCSV(this.$t('question') + ' ' + (i + 1)) + ','
			}
			texte += this.formaterCelluleCSV(this.$t('bonus')) + '\n'
			this.groupesClasses.forEach((groupe) => {
				texte += this.formaterCelluleCSV(groupe.nom) + ',' + this.formaterCelluleCSV(groupe.membres.map((membre) => this.definirInfosParticipant(membre).nom).join(' / ')) + ',' + groupe.score + ','
				for (let i = 0; i < totalQuestions; i++) {
					const points = this.resultats[i].filter((u) => u.identifiant === groupe.identifiant).reduce((total, u) => total + parseInt(u.points), 0)
					texte += points + ','
				}
				const bonus = this.donnees.bonus.find((u) => u.identifiant === groupe.identifiant)
				texte += (bonus ? bonus.points : 0) + '\n'
			})
			texte += '\n' + this.formaterCelluleCSV(this.$t('nomOuPseudo')) + ',' + this.formaterCelluleCSV(this.$t('groupe')) + ',' + this.formaterCelluleCSV(this.$t('total')) + '\n'
			this.groupesClasses.forEach((groupe) => {
				groupe.membres.forEach((membre) => {
					texte += this.formaterCelluleCSV(this.definirInfosParticipant(membre).nom) + ',' + this.formaterCelluleCSV(groupe.nom) + ',' + this.definirPointsMembre(membre) + '\n'
				})
			})
			const blob = new Blob([texte], { type: 'text/csv;charset=utf-8' })
			saveAs(blob, this.salle + '.csv')
		},
		exporter () {
			if (this.resultats.length > 0 && this.modeGroupes) {
				this.exporterGroupes()
			} else if (this.resultats.length > 0) {
				let texte = ''
				const totalQuestions = this.resultats.length
				texte += this.formaterCelluleCSV(this.$t('nomOuPseudo')) + ',' + this.formaterCelluleCSV(this.$t('total')) + ','
				for (let i = 0; i < totalQuestions; i++) {
					texte += this.formaterCelluleCSV(this.$t('question') + ' ' + (i + 1)) + ','
				}
				texte += this.formaterCelluleCSV(this.$t('bonus')) + '\n'
				this.donneesUtilisateurs.forEach((utilisateur) => {
					if (utilisateur.banni) {
						texte += this.formaterCelluleCSV(utilisateur.nom + ' (' + this.$t('banni') + ')') + ',' + utilisateur.score + ','
					} else {
						texte += this.formaterCelluleCSV(utilisateur.nom) + ',' + utilisateur.score + ','
					}
					for (let i = 0; i < totalQuestions; i++) {
						const points = this.resultats[i].filter((u) => u.identifiant === utilisateur.identifiant).reduce((total, u) => total + parseInt(u.points), 0)
						texte += points + ','
					}
					if (this.donnees.bonus.map((e) => e.identifiant).includes(utilisateur.identifiant) === true) {
						this.donnees.bonus.forEach((u) => {
							if (utilisateur.identifiant === u.identifiant) {
								texte += u.points + '\n'
							}
						})
					} else {
						texte += 0 + '\n'
					}
				})
				const blob = new Blob([texte], { type: 'text/csv;charset=utf-8' })
				const fichier = this.salle + '.csv'
				saveAs(blob, fichier)
			} else {
				this.message = this.$t('aucunResultat')
			}
		},
		rechargerDonnees (notification) {
			this.chargement = true
			this.$api.post('recuperer-donnees-salle', {
				salle: this.salle
			}).then((reponse) => {
				this.chargement = false
				this.titre = reponse.data.titre
				this.statut = reponse.data.statut
				this.donnees = reponse.data.donnees
				this.indexQuestion = parseInt(this.donnees.indexQuestion)
				this.statutQuestion = this.donnees.statutQuestion
				if (this.statutQuestion === 'question') {
					this.modale = 'question'
					this.$nextTick(() => {
						document.querySelector('#modale-question .bouton')?.focus()
					})
				}
				this.premiereReponse = this.donnees.premiereReponse
				this.ouverture = Number(this.donnees.ouverture) || 0
				this.ordreBuzz = Array.isArray(this.donnees.ordreBuzz) ? this.donnees.ordreBuzz : []
				this.definirGroupes(this.donnees)
				if (this.donnees.hasOwnProperty('options')) {
					this.options = this.donnees.options
					if (!this.options.hasOwnProperty('points')) {
						this.options.points = 1000
					}
					if (!this.options.hasOwnProperty('pointsRetranches')) {
						this.options.pointsRetranches = 500
					}
					if (!this.options.hasOwnProperty('pointsRetranchesActives')) {
						this.options.pointsRetranchesActives = false
					}
					if (!this.options.hasOwnProperty('scoreNegatif')) {
						this.options.scoreNegatif = false
					}
					if (!this.sons.sonBuzzer.includes(this.options.sonBuzzer)) {
						this.options.sonBuzzer = 'classique'
					}
					if (!this.sons.sonBonneReponse.includes(this.options.sonBonneReponse)) {
						this.options.sonBonneReponse = 'defaut'
					}
					if (!this.sons.sonMauvaiseReponse.includes(this.options.sonMauvaiseReponse)) {
						this.options.sonMauvaiseReponse = 'defaut'
					}
				}
				if (this.donnees.hasOwnProperty('textes')) {
					this.textes = this.donnees.textes
				}
				this.texte = ''
				if (this.statutQuestion === 'reponses' && this.premiereReponse !== '') {
					this.points = this.options.points
					this.pointsRetranches = this.options.pointsRetranches
					this.modale = 'utilisateur'
					if (this.options.reponses === 'ecrites' && this.textes[this.indexQuestion] && this.textes[this.indexQuestion].length > 0) {
						for (let i = 0; i < this.textes[this.indexQuestion].length; i++) {
							if (this.textes[this.indexQuestion][i].identifiant === this.identifiantRepondant) {
								this.texte = this.textes[this.indexQuestion][i].texte
							}
						}
					}
					this.$nextTick(() => {
						document.querySelector('#points')?.focus()
					})
				}
				this.reponses = this.donnees.reponses
				this.resultats = this.donnees.resultats
				if (this.statut === 'ferme') {
					this.definirDonneesUtilisateurs()
				}
				if (notification !== '') {
					this.notification = this.$t('donneesRechargees')
				}
				this.$socket.emit('connexion', { salle: this.salle, identifiant: this.identifiant, nom: this.nom, avatar: this.avatar })
			}).catch((err) => {
				this.chargement = false
				if (err.response?.data === 'salle_inexistante') {
					window.location.replace(this.hote + '/')
				} else {
					this.message = this.$t('erreurCommunicationServeur')
				}
			})
		},
		gererClavier (event) {
			if (event.key === 'Escape' && this.message !== '') {
				this.fermerMessage()
			} else if (event.key === 'Escape' && (this.modale === 'titre' || this.modale === 'langues' || this.modale === 'code-qr' || this.modale === 'score' || this.modale === 'nom-groupe' || this.modale === 'confirmation')) {
				this.fermerModale()
			} else if (event.key === 'Tab') {
				if (this.message !== '') {
					const modale = document.querySelector('#message')
					this.piegerFocus(event, modale)
				} else if (this.modale !== '') {
					const modale = document.querySelector('.modale')
					this.piegerFocus(event, modale)
				}
			}
		},
		gererFocus () {
			this.$nextTick(() => {
				if (this.elementPrecedent) {
					this.elementPrecedent.focus()
					this.elementPrecedent = null
				}
			})
		},
		piegerFocus (event, conteneur) {
			if (!conteneur) return
			const elementFocalisable = el => !el.disabled && el.tabIndex >= 0 && Boolean(el.offsetWidth || el.offsetHeight || el.getClientRects().length)
			const elementsFocalisables = Array.from(conteneur.querySelectorAll('a[href], button, textarea, input, select, [tabindex]:not([tabindex="-1"])')).filter(elementFocalisable)
			if (elementsFocalisables.length === 0) return
			const premier = elementsFocalisables[0]
			const dernier = elementsFocalisables[elementsFocalisables.length - 1]
			if (event.shiftKey) {
				if (document.activeElement === premier) {
					event.preventDefault()
					dernier.focus()
				}
			} else {
				if (document.activeElement === dernier) {
					event.preventDefault()
					premier.focus()
				}
			}
		},
		ecouterSocket () {
			this.$socket.io.on('reconnect', () => {
				this.rechargerDonnees('')
			})

			this.$socket.on('connexion', (donnees) => {
				if (!this.donnees.utilisateursBannis) {
					this.donnees.utilisateursBannis = []
				}
				const utilisateurs = donnees.utilisateurs.filter((utilisateur) => {
					return utilisateur.identifiant !== this.identifiant
				})
				utilisateurs.forEach((utilisateur) => {
					if (utilisateur.nom !== '' && utilisateur.avatar !== '') {
						utilisateur.connecte = true
					} else {
						utilisateur.connecte = false
					}
					if (this.donnees.utilisateursBannis.includes(utilisateur.identifiant)) {
						utilisateur.banni = true
					} else {
						utilisateur.banni = false
					}
				})
				this.utilisateurs = utilisateurs
				if (this.donnees.utilisateurs.map((e) => e.identifiant).includes(donnees.utilisateur.identifiant) === false) {
					if (this.donnees.utilisateursBannis.includes(donnees.utilisateur.identifiant)) {
						this.donnees.utilisateurs.push({ identifiant: donnees.utilisateur.identifiant, nom: donnees.utilisateur.nom, avatar: donnees.utilisateur.avatar, banni: true })
					} else {
						this.donnees.utilisateurs.push({ identifiant: donnees.utilisateur.identifiant, nom: donnees.utilisateur.nom, avatar: donnees.utilisateur.avatar, banni: false })
					}
				}
				this.donnees.utilisateurs.forEach((utilisateur, index) => {
					utilisateurs.forEach((u) => {
						if (utilisateur.identifiant === u.identifiant) {
							this.donnees.utilisateurs[index].nom = u.nom
							this.donnees.utilisateurs[index].avatar = u.avatar
							this.donnees.utilisateurs[index].banni = u.banni
						}
					})
				})
				const donneesUtilisateurs = this.donnees.utilisateurs.filter((utilisateur) => {
					return utilisateur.identifiant !== this.identifiant
				})
				this.donnees.utilisateurs = donneesUtilisateurs
				this.$socket.emit('utilisateurs', { salle: this.salle, utilisateurs: donneesUtilisateurs })
			})

			this.$socket.on('deconnexion', (identifiant) => {
				const parti = this.utilisateurs.find((utilisateur) => utilisateur.identifiant === identifiant && utilisateur.connecte && utilisateur.nom !== '')
				if (parti) this.annoncer(this.$t('participantDeconnecte', { nom: parti.nom }))
				const utilisateurs = JSON.parse(JSON.stringify(this.utilisateurs))
				utilisateurs.forEach((utilisateur, indexUtilisateur) => {
					if (utilisateur.identifiant === identifiant) {
						utilisateurs.splice(indexUtilisateur, 1, { identifiant: utilisateur.identifiant, nom: utilisateur.nom, avatar: utilisateur.avatar, connecte: false })
					}
				})
				this.utilisateurs = utilisateurs
			})

			this.$socket.on('sallesupprimee', () => {
				window.location.replace(this.hote + '/')
			})

			this.$socket.on('question', (indexQuestion) => {
				this.chargement = false
				this.preparerOuverture(0)
				this.indexQuestion = indexQuestion
				this.statutQuestion = 'question'
				this.premiereReponse = ''
				this.repondant = ''
				this.texte = ''
				this.reponses.push([])
				this.resultats.push([])
				this.textes.push([])
				this.modale = 'question'
				this.$nextTick(() => {
					document.querySelector('#modale-question .bouton')?.focus()
				})
			})

			this.$socket.on('reponses', (ouverture) => {
				this.chargement = false
				this.statutQuestion = 'reponses'
				if (Number(ouverture) !== this.ouverture) this.preparerOuverture(Number(ouverture))
			})

			this.$socket.on('essai', (essai) => {
				if (essai?.type === 'flash' && Number(essai.moment) > 0) {
					executerFlash(Number(essai.moment), this.audioActive).then((resultat) => this.$socket.envoyerResultatEssai(essai.id, resultat))
				}
			})
			this.$socket.on('reponse', (reponse) => {
				this.recevoirBuzz(reponse)
			})

			this.$socket.on('texte', (donnees) => {
				if (donnees.salle === this.salle && donnees.identifiant === this.identifiantRepondant) {
					this.texte = donnees.texte
					this.$socket.emit('texteenvoye', { salle: this.salle, identifiant: donnees.identifiant, indexQuestion: this.indexQuestion, texte: this.texte })
				}
			})

			this.$socket.on('premierereponse', (identifiant) => {
				this.reponses[this.indexQuestion].push(identifiant)
			})

			this.$socket.on('texteenvoye', (donnees) => {
				this.textes[this.indexQuestion]?.push({ identifiant: donnees.identifiant, texte: donnees.texte })
			})

			this.$socket.on('reponserefusee', (donnees) => {
				this.premiereReponse = donnees.premiereReponse
				this.repondant = donnees.repondant
				if (this.premiereReponse === '' && this.modale === 'utilisateur') {
					this.modale = ''
					this.texte = ''
					this.gererFocus()
				}
			})

			this.$socket.on('reponseannulee', () => {
				this.chargement = false
			})

			this.$socket.on('reponsecomptabilisee', (donnees) => {
				this.chargement = false
				if (donnees.type === 'bonne-reponse') {
					this.statutQuestion = ''
				}
				if (this.resultats[donnees.indexQuestion].map((e) => e.identifiant).includes(donnees.identifiant) === true) {
					this.resultats[donnees.indexQuestion].forEach((resultat, indexResultat) => {
						if (resultat.identifiant === donnees.identifiant) {
							this.resultats[donnees.indexQuestion][indexResultat].points = parseInt(this.resultats[donnees.indexQuestion][indexResultat].points) + parseInt(donnees.points)
						}
					})
				} else {
					this.resultats[donnees.indexQuestion].push({ identifiant: donnees.identifiant, points: parseInt(donnees.points), repondant: donnees.repondant })
				}
			})

			this.$socket.on('score', (donnees) => {
				this.chargement = false
				if (this.donnees.bonus.map((e) => e.identifiant).includes(donnees.identifiant) === true) {
					this.donnees.bonus.forEach((bonus, indexBonus) => {
						if (bonus.identifiant === donnees.identifiant) {
							this.donnees.bonus[indexBonus].points = parseInt(donnees.bonus)
						}
					})
				} else {
					this.donnees.bonus.push({ identifiant: donnees.identifiant, points: parseInt(donnees.bonus) })
				}
				this.notification = this.$t('scoreModifie')
			})

			this.$socket.on('groupes', (donnees) => {
				this.definirGroupes({ modeGroupes: donnees.modeGroupes, groupes: donnees.groupes, repondant: this.repondant })
			})

			this.$socket.on('groupesverrouilles', () => {
				this.message = this.$t('groupesVerrouilles')
			})

			this.$socket.on('groupessansmembres', () => {
				this.chargement = false
				this.message = this.$t('groupesSansMembres')
			})

			this.$socket.on('groupesvides', () => {
				this.chargement = false
				this.message = this.$t('aucunGroupeAvecMembres')
			})

			this.$socket.on('informations', (donnees) => {
				const avant = this.utilisateurs.find((utilisateur) => utilisateur.identifiant === donnees.identifiant)
				if (donnees.nom && (!avant || avant.nom === '' || !avant.connecte)) this.annoncer(this.$t('participantConnecte', { nom: donnees.nom }))
				const utilisateurs = JSON.parse(JSON.stringify(this.utilisateurs))
				utilisateurs.forEach((utilisateur, indexUtilisateur) => {
					if (utilisateur.identifiant === donnees.identifiant) {
						utilisateurs[indexUtilisateur].nom = donnees.nom
						utilisateurs[indexUtilisateur].avatar = donnees.avatar
						utilisateurs[indexUtilisateur].connecte = true
					}
				})
				this.utilisateurs = utilisateurs
				const donneesUtilisateurs = JSON.parse(JSON.stringify(this.donnees.utilisateurs))
				donneesUtilisateurs.forEach((utilisateur, indexUtilisateur) => {
					if (utilisateur.identifiant === donnees.identifiant) {
						donneesUtilisateurs[indexUtilisateur].nom = donnees.nom
						donneesUtilisateurs[indexUtilisateur].avatar = donnees.avatar
					}
				})
				this.donnees.utilisateurs = donneesUtilisateurs
			})

			this.$socket.on('erreur', () => {
				this.chargement = false
				this.message = this.$t('erreurCommunicationServeur')
			})

			this.$socket.on('erreursalle', () => {
				this.chargement = false
				this.message = this.$t('salleInexistante')
			})
		}
	}
}
</script>

<style scoped>
#boutons {
	display: flex;
	justify-content: flex-end;
	align-items: center;
	font-size: 24px;
	margin-left: 20px;
	cursor: pointer;
}

#boutons .recharger,
#boutons #conteneur-fx {
	margin-right: 20px;
}

#titre span,
#titre button,
#boutons span,
#boutons button {
	line-height: 1;
}

#titre span.titre {
	display: inline-block;
	max-width: calc(100% - 23px);
	overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

#titre .modifier {
	display: inline-block;
	margin-left: 5px;
	visibility: hidden;
	cursor: pointer;
}

#titre:hover .modifier {
	visibility: visible;
}

#titre #afficher,
#titre #copier {
	display: inline-block;
	font-size: 24px;
	margin-left: 10px;
	cursor: pointer;
}

.informations {
	display: flex;
	flex-wrap: wrap;
	font-weight: 700;
	width: 100%;
	border: 2px solid var(--raised);
	border-radius: 0.5em;
	background: var(--raised);
	padding: 15px 20px;
}

.informations > span {
	margin-right: 5px;
}

.informations .icone {
	display: inline-block;
	font-size: 24px;
	font-weight: 400;
	margin-left: 10px;
	line-height: 1;
	cursor: pointer;
}

#afficher:active,
#copier:active {
	opacity: 0.7;
}

#section-parametres {
	margin-bottom: 25px;
}

#section-parametres + .section {
	margin-top: 25px!important;
}

#section-parametres .conteneur-parametres {
	display: flex;
    flex-wrap: wrap;
    justify-content: flex-start;
}

#section-parametres.section h3 {
	display: block;
	width: 100%;
	font-weight: 700;
	font-size: 17px;
	margin-bottom: 10px;
	line-height: 1.2;
}

#section-parametres .parametre {
	margin-right: 30px;
}

#section-parametres .conteneur-son {
	display: flex;
	align-items: center;
	margin-bottom: 15px;
}

#section-parametres select {
	font-size: 16px;
	font-weight: 400;
	border: 1px solid var(--line-strong);
	border-radius: 4px;
	padding: 5px 30px 5px 10px;
	background: var(--panel) url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" height="14" viewBox="0 0 29 14" width="29"><path fill="%23f3f3f4" d="M9.37727 3.625l5.08154 6.93523L19.54036 3.625" /></svg>') center right no-repeat;
	cursor: pointer;
}

#section-parametres select:disabled {
	cursor: default;
}

#section-parametres .conteneur-son .icone {
	font-size: 24px;
	line-height: 1;
	margin-left: 10px;
	cursor: pointer;
}

#section-parametres .conteneur-son .icone:disabled {
	opacity: 0.4;
	cursor: default;
}

#section-parametres .bouton-radio {
	display: inline-block;
	position: relative;
	padding-left: 30px;
	cursor: pointer;
	font-size: 16px;
	user-select: none;
	margin-bottom: 15px;
	margin-right: 15px;
	line-height: 22px;
}

#section-parametres .bouton-radio:last-child {
	margin-right: 0;
}

#section-parametres .bouton-radio input {
	position: absolute;
	opacity: 0;
	width: 1px;
	height: 1px;
	margin: 0;
}

#section-parametres .bouton-radio:has(input:focus-visible) .coche {
	outline: 3px solid var(--amber);
	outline-offset: 2px;
}

#section-parametres .coche {
	position: absolute;
	top: 0;
	left: 0;
	height: 22px;
	width: 22px;
	background-color: var(--raised);
	border: 1px solid var(--edge);
	border-radius: 50%;
}

#section-parametres .bouton-radio:hover input ~ .coche {
	background-color: var(--edge);
}

#section-parametres .bouton-radio input:checked ~ .coche {
	background-color: var(--green);
	border-color: var(--green);
}

#section-parametres .coche:after {
	content: '';
	position: absolute;
	display: none;
}

#section-parametres .bouton-radio input:checked ~ .coche:after {
	display: block;
}

#section-parametres .bouton-radio .coche:after {
	top: 6px;
	left: 6px;
	width: 10px;
	height: 10px;
	border-radius: 50%;
	background: var(--panel);
}

#section-parametres input[type="number"] {
	width: 100px!important;
	padding: 5px 10px!important;
	margin: 0 0 15px 0!important;
}

.utilisateurs {
	display: flex;
	justify-content: flex-start;
	flex-wrap: wrap;
}

.utilisateurs .utilisateur {
	position: relative;
	padding: 10px;
	border: 1px solid var(--line-strong);
	border-radius: 7px;
	margin-bottom: 20px;
}

.utilisateurs .utilisateur.desactive {
	background: var(--line);
}

.utilisateurs .utilisateur .affecter-groupe {
	display: block;
	width: 100%;
	margin-top: 10px;
	font-size: 14px;
	border: 1px solid var(--line-strong);
	border-radius: 4px;
	padding: 4px 30px 4px 8px;
	background: var(--panel) url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" height="14" viewBox="0 0 29 14" width="29"><path fill="%23f3f3f4" d="M9.37727 3.625l5.08154 6.93523L19.54036 3.625" /></svg>') center right no-repeat;
	cursor: pointer;
}

.utilisateurs .utilisateur .affecter-groupe:disabled {
	cursor: default;
}

.utilisateurs .utilisateur.groupe {
	display: flex;
	flex-direction: column;
	align-items: stretch;
}

.utilisateurs .utilisateur.groupe span.entete-groupe {
	display: flex;
	align-items: center;
	gap: 10px;
	margin-bottom: 12px;
	text-align: left;
}

.icone-groupe,
.utilisateurs .utilisateur.groupe span.icone-groupe {
	display: inline-flex;
	justify-content: center;
	align-items: center;
	flex-shrink: 0;
	width: 40px;
	height: 40px;
	border-radius: 50%;
	color: var(--text);
}

.icone-groupe i {
	font-size: 24px;
}

.utilisateurs .utilisateur.groupe .modifier-groupe {
	flex-shrink: 0;
	margin-left: auto;
	line-height: 1;
	color: var(--text);
	font-size: 24px;
	padding: 3px 1rem;
	background: var(--panel);
	border: 1px solid var(--line-strong);
	border-radius: 4px;
	cursor: pointer;
	opacity: 0;
}

.utilisateurs .utilisateur.groupe span.nom-groupe {
	font-weight: 700;
	font-size: 17px;
	text-align: left;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.utilisateurs .utilisateur.groupe .membres-groupe {
	display: flex;
	flex-wrap: wrap;
	align-content: flex-start;
	gap: 8px;
	flex-grow: 1;
	margin-bottom: 10px;
}

.utilisateurs .utilisateur.groupe span.membres-groupe.vide {
	display: block;
	text-align: left;
	font-size: 16px;
	color: var(--muted);
}

.utilisateurs .utilisateur.groupe .membre {
	display: inline-flex;
	align-items: center;
	gap: 8px;
	max-width: 100%;
	padding: 3px;
	background: var(--raised);
	border: 1px solid var(--line-strong);
	border-radius: 2em;
	font-size: 16px;
}

.utilisateurs .utilisateur.groupe.desactive .membre {
	background: var(--panel);
}

.utilisateurs .utilisateur.groupe span.avatar-membre {
	flex-shrink: 0;
	width: 24px;
	height: 24px;
	border-radius: 50%;
	overflow: hidden;
	background: var(--raised);
}

.utilisateurs .utilisateur.groupe .avatar-membre img {
	display: block;
	width: 24px;
	height: 24px;
	object-fit: cover;
}

.utilisateurs .utilisateur.groupe span.nom-membre {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.utilisateurs .utilisateur.groupe .membre .bannir {
	display: inline-flex;
	opacity: 1;
	position: static;
	flex-shrink: 0;
	font-size: 24px;
	line-height: 1;
}

.utilisateurs .utilisateur.groupe .membre .bannir i {
	font-size: 24px;
}

.utilisateurs .utilisateur span,
.utilisateurs .utilisateur button {
	display: block;
	text-align: center;
}

.utilisateurs .utilisateur span.avatar img {
	border-radius: 50%;
	max-width: 150px;
	max-height: 160px;
}

.utilisateurs .utilisateur span.nom {
	font-weight: 700;
	font-size: 18px;
	margin-top: 10px;
}

.utilisateurs .utilisateur span.score {
	position: relative;
	padding-top: 10px;
	margin-top: 10px;
	border-top: 1px solid var(--line-strong);
	font-weight: 700;
	font-size: 18px;
	cursor: pointer;
}

.utilisateurs .utilisateur .score .modifier {
	position: absolute;
	top: 8px;
	right: 0;
	line-height: 1;
	color: var(--text);
	font-size: 24px;
	padding: 3px 1rem;
	background: var(--panel);
	border: 1px solid var(--line-strong);
	border-radius: 4px;
	opacity: 0;
}

.utilisateurs .utilisateur .score:hover .modifier,
.utilisateurs .utilisateur .score .modifier:focus-visible,
.utilisateurs .utilisateur.groupe .entete-groupe:hover .modifier-groupe,
.utilisateurs .utilisateur.groupe .modifier-groupe:focus-visible {
	opacity: 1;
}

.utilisateurs .utilisateur .bannir {
	position: absolute;
	top: 5px;
	right: 5px;
	line-height: 1;
	color: var(--muted);
	font-size: 24px;
	cursor: pointer;
	opacity: 0;
}

.utilisateurs .utilisateur:hover .bannir,
.utilisateurs .utilisateur .bannir:focus-visible {
	opacity: 1;
}

.utilisateurs .utilisateur.banni {
	opacity: 0.5;
}

.vide + h3 {
	margin-top: 40px;
}

.utilisateurs + h3 {
	margin-top: 25px;
}

h3.bannis {
	display: flex;
	align-items: center;
}

.afficher-bannis {
	font-size: 24px;
	color: var(--muted);
	line-height: 1;
	margin-left: 10px;
	cursor: pointer;
}

#modale-confirmation {
	text-align: center;
	max-width: 500px;
}

#modale-confirmation .conteneur {
	padding: 30px 25px;
}

#modale-langues .contenu {
	display: flex;
}

#modale-langues .contenu button {
    display: flex;
    justify-content: center;
	align-items: center;
	font-size: 16px;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: 1px solid var(--line-strong);
    margin-right: 10px;
	cursor: pointer;
}

#modale-langues .contenu button.selectionne {
    background: var(--raised);
    color: var(--text);
    border: 1px solid var(--line-strong);
    cursor: default;
}

#modale-utilisateur {
	max-width: 450px;
	text-align: center;
}

#modale-utilisateur .conteneur {
	height: 100%;
}

#modale-utilisateur .avatar img {
	border-radius: 50%;
	max-width: 250px;
}

#modale-utilisateur .nom {
	font-weight: 700;
	font-size: 20px;
	margin-top: 20px;
	margin-bottom: 20px;
}

#modale-utilisateur .nom + .nom-groupe {
	display: flex;
	justify-content: center;
	align-items: center;
	gap: 8px;
	font-size: 17px;
	margin-top: -10px;
	margin-bottom: 20px;
	color: var(--muted);
}

#modale-utilisateur .nom-groupe .icone-groupe {
	width: 30px;
	height: 30px;
}

#modale-utilisateur .nom-groupe .icone-groupe i {
	font-size: 20px;
}

#modale-utilisateur .texte,
#modale-utilisateur .points {
	text-align: left;
}

#modale-utilisateur .texte {
	margin-bottom: 20px;
}

#modale-utilisateur .texte span {
	display: block;
	padding: 10px 15px;
	border-radius: 4px;
	border: 1px solid var(--line-strong);
	white-space: pre-line;
	max-height: 70px;
	overflow: auto;
}

#modale-utilisateur .bouton {
	width: calc(50% - 10px);
}

.avertissement-suppression {
	display: flex;
	align-items: center;
	gap: 10px;
	margin-bottom: 16px;
	padding: 14px 20px;
	border: 1px solid var(--amber);
	border-radius: 12px;
	background: rgb(255 201 77 / 0.08);
	font-variant-numeric: tabular-nums;
}

.avertissement-suppression i {
	color: var(--amber);
	font-size: 22px;
}

.modale .conteneur .bouton.secondaire {
	color: var(--text);
	background: var(--raised);
	border-color: var(--line-strong);
}

.modale .conteneur .bouton.secondaire:hover {
	background: var(--raised-hover);
}

#modale-utilisateur .chrono {
	margin: -4px 0 16px;
	text-align: center;
}

#modale-utilisateur .marge {
	color: var(--muted);
	font-size: 14px;
	font-variant-numeric: tabular-nums;
	margin-bottom: 8px;
}

#modale-utilisateur .marge.serre strong {
	color: var(--amber);
	font-weight: 600;
}

#modale-utilisateur .ordre-buzz {
	list-style: none;
	text-align: left;
	border: 1px solid var(--line);
	border-radius: 10px;
	padding: 4px 12px;
	max-height: 140px;
	overflow: auto;
}

#modale-utilisateur .ordre-buzz li {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 4px 0;
	font-size: 14px;
	font-variant-numeric: tabular-nums;
}

#modale-utilisateur .ordre-buzz li + li {
	border-top: 1px solid var(--line);
}

#modale-utilisateur .ordre-buzz .rang {
	color: var(--muted);
	width: 1.2em;
}

#modale-utilisateur .ordre-buzz .qui {
	flex: 1;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

#modale-utilisateur .ordre-buzz .drapeaux span {
	color: var(--amber);
	font-size: 12px;
	border: 1px solid var(--line-strong);
	border-radius: 999px;
	padding: 0 6px;
	margin-left: 4px;
}

#modale-utilisateur .ordre-buzz .temps {
	color: var(--muted);
}

#modale-utilisateur .bouton:first-child {
	color: var(--text);
	background: var(--raised);
	border-color: var(--line-strong);
}

#modale-utilisateur .bouton:first-child:hover {
	background: var(--raised-hover);
}

#modale-question {
	width: auto;
	max-width: 90%;
}

#modale-question .conteneur {
	height: 100%;
}

#modale-question .question {
	display: block;
	font-size: 20px;
	font-weight: 700;
	margin-bottom: 10px;
	text-align: center;
}

#modale-question .icone,
#modale-question {
	font-size: 0;
	line-height: 1;
}

#modale-question .icone i {
	font-size: 40vh;
}

@media screen and (orientation: landscape) and (max-height: 479px) {
	#modale-utilisateur {
		height: 90%;
	}
}

@media screen and (max-width: 479px) {
	#modale-utilisateur .bouton {
		width: 100%;
		margin-right: 0;
	}

	#modale-utilisateur .bouton:first-child {
		margin-bottom: 20px;
	}
}

@media screen and (max-width: 599px) {
	.utilisateurs {
		justify-content: space-between;
	}

	.utilisateurs .utilisateur {
		width: 47%;
		margin-right: 0;
	}

	.utilisateurs .utilisateur span.avatar img {
		max-width: 100%;
	}

	.utilisateurs .utilisateur.groupe {
		width: 100%;
	}
}

@media screen and (min-width: 600px) and (max-width: 1023px) {
	.utilisateurs .utilisateur {
		width: 31%;
		margin-right: 3.5%;
	}

	.utilisateurs .utilisateur:nth-child(3n) {
		margin-right: 0;
	}

	.utilisateurs .utilisateur.groupe {
		width: 48.25%;
		margin-right: 3.5%;
	}

	.utilisateurs .utilisateur.groupe:nth-child(2n) {
		margin-right: 0;
	}
}

@media screen and (min-width: 1024px) {
	.utilisateurs .utilisateur {
		width: 23.5%;
		margin-right: 2%;
	}

	.utilisateurs .utilisateur:nth-child(4n) {
		margin-right: 0;
	}

	.utilisateurs .utilisateur.groupe {
		width: 32%;
		margin-right: 2%;
	}

	.utilisateurs .utilisateur.groupe:nth-child(3n) {
		margin-right: 0;
	}
}
</style>

<style>
#modale-codeqr .contenu {
	text-align: center;
}

#modale-codeqr #qr {
	display: inline-block;
}

#modale-codeqr #qr img {
	max-width: 100%;
	height: auto;
	max-height: 60vh;
}
</style>
