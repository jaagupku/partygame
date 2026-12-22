import { get, derived } from 'svelte/store';

import { createLocalStorageStore } from '#lib/local-storage-store.js';

export const locales = [
	{ code: 'en', label: 'English' },
	{ code: 'et', label: 'Eesti' }
] as const;

export type Locale = (typeof locales)[number]['code'];

const fallbackLocale: Locale = 'en';
const appName = 'Mänguõhtu';

type Widen<T> = T extends string
	? string
	: T extends number
		? number
		: T extends boolean
			? boolean
			: T extends (...args: infer Args) => infer Return
				? (...args: Args) => Return
				: T extends readonly (infer Item)[]
					? Widen<Item>[]
					: T extends object
						? { -readonly [Key in keyof T]: Widen<T[Key]> }
						: T;

function defineMessages<T>(value: T): Widen<T> {
	return value as Widen<T>;
}

const en = defineMessages({
	tv: {
		questionOf: (number: number, total: number) => `Question ${number} of ${total}`,
		topicOf: (number: number, total: number) => `Topic ${number} of ${total}`,
		roundOf: (number: number, total: number) => `Round ${number} of ${total}`,
		countOf: (count: number, total: number) => `${count} of ${total}`,
		answerReveal: 'Answer reveal',
		results: 'Results',
		paused: 'Paused',
		votingSoon: 'Voting soon',
		answered: 'answered',
		voted: 'voted',
		ready: 'ready',
		gotItRight: 'got it right',
		thisQuestion: 'This question',
		votes: 'Votes',
		closestWins: 'Closest wins',
		onlyDrawing: 'Only one drawing',
		noVotes: 'No votes · points shared',
		noDrawings: 'No drawings',
		closestPin: 'Closest pin',
		noPin: 'No pin',
		offBy: (distance: string) => `Off by ${distance}`,
		range: (min: string, max: string) => `${min} to ${max}`,
		dropPin: 'Drop a pin on your phone',
		buzz: 'Buzz!',
		buzzersClosed: 'Buzzers closed',
		nobodyBuzzed: 'Nobody has buzzed yet',
		answersOutLoud: 'answers out loud',
		playSound: 'Play sound',
		pauseSound: 'Pause sound',
		join: 'Grab your phone and join',
		goTo: 'Go to',
		orScan: 'Or scan to join',
		players: 'Players',
		hostStarts: 'Waiting for the host to start',
		playerStarts: (name: string) => `${name} starts the game`,
		standings: 'Standings',
		finalResults: 'Final results',
		bestMoments: 'Best moments',
		movedUp: 'Moved up',
		writePrompts: 'Write a topic and a plot twist',
		plotTwist: 'Plot twist',
		topic: 'Topic'
	},
	phone: {
		place: (place: number) => {
			const tail = place % 100 >= 11 && place % 100 <= 13 ? 0 : place % 10;
			return `${place}${['th', 'st', 'nd', 'rd'][tail] ?? 'th'}`;
		},
		yourPlace: (place: string) => `Place ${place}`,
		yourPoints: (points: string) => `${points} points`,
		pts: 'pts',
		timeLeft: 'Time left',
		lockIn: 'Lock in',
		lockedIn: 'Locked in',
		changeAnswer: 'Change answer',
		send: 'Send',
		done: 'Done',
		nextDrawing: 'Next drawing',
		timeUp: 'Time’s up',
		right: 'Right!',
		notThisTime: 'Not this time',
		lookAtTv: 'Look at the TV',
		movedTo: 'now',
		buzz: 'BUZZ',
		youreFirst: 'You’re first!',
		sayAnswer: 'Say your answer',
		isAnswering: (name: string) => `${name} is answering`,
		lockedOut: 'Locked out',
		getReady: 'Get ready',
		youreIn: 'You’re in',
		start: 'Start game',
		needPlayers: (count: number) => `${count} players needed`,
		youWon: 'You won!',
		gameOver: 'Game over',
		next: 'Next',
		ready: 'Ready',
		notReady: 'Not ready',
		less: 'Less',
		more: 'More',
		erase: 'Erase last digit',
		minusSign: 'Minus',
		answer: 'Your answer',
		vote: 'Vote',
		yours: 'Yours',
		drawing: (letter: string) => `Drawing ${letter}`,
		thinBrush: 'Thin brush',
		mediumBrush: 'Medium brush',
		thickBrush: 'Thick brush',
		topicToDraw: 'Topic to draw',
		topicExample: 'A day at the beach…',
		twistToVote: 'Plot twist to vote on',
		twistExample: 'Most likely to go wrong…',
		cantVote: 'You sit this vote out',
		endNow: 'Tap again to end it'
	},
	hostPhone: {
		round: (round: number) => `Round ${round}`,
		answeredBy: (count: number, total: number) => `${count} of ${total}`,
		stillWaiting: 'Still waiting for',
		stopAnswers: 'Stop answers',
		showAnswer: 'Show answer',
		startVote: 'Start the vote',
		showVotes: 'Show the votes',
		nextQuestion: 'Next question',
		nextRound: 'Next round',
		finalResults: 'Final results',
		checkAnswers: 'Check the answers',
		openBuzzers: 'Open buzzers',
		closeBuzzers: 'Close buzzers',
		back: 'Back',
		restart: 'Restart',
		scores: 'Scores',
		hideScores: 'Hide scores',
		points: 'Points',
		pause: 'Pause',
		play: 'Play',
		restartClip: 'Start the clip again',
		volume: 'Volume',
		buzzed: (name: string) => `${name} buzzed`,
		wrong: 'Wrong',
		right: 'Right',
		showOnTv: (name: string) => `Show ${name}’s answer on the TV`,
		step: 'Points to add or take',
		addTo: (points: string, name: string) => `Add ${points} to ${name}`,
		takeFrom: (points: string, name: string) => `Take ${points} from ${name}`,
		scoreAgain: 'Score the answers again',
		showFinale: 'Show the winner',
		replayFinale: 'Start over',
		autoplay: 'Autoplay'
	},
	drawingMashup: {
		title: 'Drawing Mashup',
		description: 'Write topics, draw together, and vote using surprise criteria.',
		writing: 'Write the prompts',
		drawing: 'Time to draw',
		voting: 'Vote on the surprise criterion',
		results: 'Topic results',
		showcase: 'Meet the artwork',
		criterionReveal: 'Plot twist!',
		criterionSecret: 'The criterion arrives in a moment…',
		plotTwist: 'Plot twist!',
		votingSoon: 'Voting opens soon',
		introProgress: 'Until voting opens',
		finished: 'Gallery',
		topic: 'Drawing topic',
		criterion: 'Voting criterion',
		writingSeconds: 'Writing time (seconds)',
		drawingSeconds: 'Time per drawing (seconds)',
		votingSeconds: 'Voting time per topic (seconds)',
		language: 'Game language for built-in prompts',
		done: 'Done',
		ready: 'Ready — waiting for the others',
		saving: 'Saving…',
		saved: 'Saved',
		unsaved: 'Saved on this device; waiting to sync',
		drawingOf: (n: number, total: number) => `Drawing ${n} of ${total}`,
		moveOn: (n: number) => `Time to move on to drawing ${n}!`,
		commendTopic: 'Commend the topic (+10)',
		commendCriterion: 'Commend the criterion (+10)',
		own: 'Your drawing',
		cannotVote: "You can't vote right now",
		pause: 'Pause',
		resume: 'Resume',
		paused: 'Game paused',
		advance: 'End this phase',
		confirmAdvance: 'End this phase now? Saved work will be submitted.',
		progress: 'Players ready',
		timeLeft: 'Time left',
		queue: 'Your drawings',
		waiting: 'Follow the prompts on your device.',
		points: 'points',
		votes: 'votes',
		voteCount: (count: number) => `${count} ${count === 1 ? 'vote' : 'votes'}`,
		artistPoints: 'Artist points',
		topicCommendations: 'Topic commendations',
		criterionCommendations: 'Criterion commendations',
		uncontested: 'Only one drawing was submitted. Its artist receives all 1,000 points.',
		no_votes: 'No drawing votes were cast. The 1,000 points are shared equally.',
		empty: 'No drawings were submitted for this topic. No points awarded.',
		revealArtists: 'Meet the artists',
		revealVotes: 'Who voted for whom?',
		revealPoints: 'Splitting the 1,000 points',
		revealBonuses: 'A little love for the writers',
		revealSummary: 'The results are in!',
		previous: 'Previous',
		next: 'Next',
		gallery: 'Drawing gallery',
		galleryError: 'Could not load the drawing. Retrying…',
		retry: 'Retry',
		createFailed: 'Could not create the game. Please try again.',
		error: 'Could not save that action. Please try again.',
		closed: 'This phase has closed.',
		conflict: 'This draft changed on another connection. The saved version has been restored.',
		incomplete: 'Complete every field or drawing before marking yourself done.',
		invalid_drawing: 'This drawing could not be saved. Check the drawing limits.',
		invalid_vote: 'That vote or commendation is not allowed.',
		forbidden: 'This action is not available to you.',
		stale: 'The game has moved on. Your view has been refreshed.',
		needs_three_players: 'At least 3 connected players are needed.',
		drawing_votes: 'Most drawing votes',
		drawing_topic: 'Most loved topics',
		drawing_criterion: 'Most loved criteria',
		fallbackTopics: [
			'A celebration',
			'A journey',
			'An unusual home',
			'Life underwater',
			'The distant future',
			'A mysterious place',
			'A day at work',
			'A surprising friendship',
			'A new invention',
			'A magical forest',
			'An unexpected visitor',
			'A holiday'
		],
		fallbackCriteria: [
			'Most chaotic',
			'Most luxurious',
			'Most likely to go wrong',
			'Most welcoming',
			'Most mysterious',
			'Most dramatic',
			'Most relaxing',
			'Most surprising',
			'Most adventurous',
			'Most ridiculous',
			'Most futuristic',
			'Most heartwarming'
		]
	},
	common: {
		appName,
		language: 'Language',
		home: 'Home',
		back: 'Back',
		cancel: 'Cancel',
		close: 'Close',
		save: 'Save',
		saveDetails: 'Save Details',
		saveRound: 'Save Round',
		loading: 'Loading...',
		live: 'Live',
		disconnected: 'Disconnected',
		on: 'On',
		off: 'Off',
		host: 'Host',
		manageDefinitions: 'Game Library',
		adminStats: 'Admin Stats',
		createGame: 'Start Game',
		edit: 'Edit',
		remove: 'Remove',
		add: 'Add',
		preview: 'Preview',
		rounds: 'Rounds',
		steps: 'questions',
		selected: 'Selected',
		connection: 'Connection',
		question: 'Question',
		answerReveal: 'Answer Reveal',
		revealedAnswer: 'Revealed answer',
		correctAnswer: 'Correct answer',
		score: 'Score',
		pointsWord: 'points',
		breadcrumb: 'Breadcrumb'
	},
	presentationAudio: {
		title: 'Sound',
		enable: 'Enable sound',
		music: 'Music',
		effects: 'Sound effects',
		personal: 'Personal confirmations',
		musicVolume: 'Music volume',
		effectsVolume: 'Effects volume'
	},
	theme: {
		appTheme: 'App theme',
		gameTheme: 'Game theme',
		light: 'Light',
		dark: 'Dark',
		system: 'System',
		palette: 'Palette',
		customColors: 'Custom colors',
		background: 'Background',
		surface: 'Surface',
		text: 'Text',
		primary: 'Primary',
		accent: 'Accent',
		resetCustomColors: 'Reset custom colors'
	},
	auth: {
		login: 'Log In',
		signup: 'Sign Up',
		logout: 'Log Out',
		email: 'Email',
		password: 'Password',
		displayName: 'Display name',
		loginFailed: 'Could not log in with those credentials.',
		signupFailed: 'Could not create an account.',
		needAccount: 'Need an account? Sign up',
		haveAccount: 'Already have an account? Log in'
	},
	calorieGame: {
		title: 'Calorie Guessing',
		subtitle: 'Guess calories or choose the product with more energy.',
		guess: 'Guess the calories',
		compare: 'Which has more calories?',
		mixed: 'Mixed',
		submit: 'Submit guess',
		captured: 'Nutrition recorded',
		revealTime: 'Correct calorie reveal time',
		unavailable:
			'Not enough products are available for these options. Try a shorter game or retry later.',
		closenessTitle: 'Calorie closeness',
		closenessDescription:
			'Every player earns points based on percentage distance from the recorded calories.',
		per100g: 'kcal per 100 g',
		per100ml: 'kcal per 100 ml',
		attribution: 'Product data and images: Open Food Facts contributors',
		dataset: 'Download dataset (ODbL)',
		imageLicense: 'Image license (CC BY-SA)',
		selection:
			'Products sold in Estonia are preferred, with international products added when needed.'
	},
	priceGame: {
		retailers: {
			rimi: 'Rimi',
			klick: 'Klick',
			tootemaailm: 'Tootemaailm',
			eantiik: 'E-antiik',
			arvutitark: 'Arvutitark',
			reserved: 'Reserved'
		},
		title: 'Price Guessing',
		subtitle: 'Guess real product prices or choose which item costs more.',
		mode: 'Question mode',
		guess: 'Guess the price',
		compare: 'Which costs more?',
		mixed: 'Mixed',
		productRange: 'Categories',
		groceries: 'Groceries',
		electronics: 'Electronics',
		furniture: 'Furniture',
		antiques: 'Antiques & vintage',
		clothing: 'Clothing',
		questions: 'Questions',
		answerTime: 'Answer time',
		revealTime: 'Correct price reveal time',
		ready: 'Ready',
		notReady: 'Not ready',
		seconds: 'seconds',
		hostPaced: 'Host-paced',
		automatic: 'Automatic',
		progression: 'Progression',
		submit: 'Submit price',
		loading: 'Loading product availability...',
		unavailable:
			'Not enough products are available for these options. Try a shorter game or other categories.',
		loadFailed: 'Could not load product availability.',
		createFailed: 'Could not create the game. Please try again.',
		retry: 'Try again',
		captured: 'Prices recorded',
		noDataset: 'No product dataset yet',
		results: 'Answers and points',
		answer: 'Answer',
		points: 'Points',
		source: 'View product',
		imageUnavailable: 'Product image unavailable',
		closenessTitle: 'Price closeness',
		closenessDescription:
			'Every player earns points based on percentage distance from the recorded price.'
	},

	continueGame: {
		title: 'Keep playing',
		preparing: 'Preparing next game...',
		playAgain: 'Play again',
		chooseAnother: 'Choose another game',
		help: 'Keep the same players and join code. Scores reset for the next game. Prepare the lobby, then start when everyone is ready.',
		prepare: 'Prepare next game',
		loadFailed: 'Could not load game settings. Please try again.',
		missingSettings:
			'The original settings were not saved. Review these settings before continuing.',
		archiveFailed:
			'Could not save the finished game to history. Your results are safe here; please try again.',
		changed: 'This lobby has already moved on. Synchronizing the current game.',
		unavailable:
			'There is not enough content for these settings. Change the settings or try again.',
		failed: 'Could not prepare the next game. Please try again.'
	},
	gameCatalog: {
		drawingMashup: {
			title: 'Drawing Mashup',
			description: 'Write topics, draw together, and vote using surprise criteria.',
			caption: 'Draw and vote'
		},
		title: 'Choose a game',
		available: 'Ready to play',
		comingSoon: 'Coming soon',
		loading: 'Loading games...',
		loadFailed: 'Could not load games. Please try again.',
		retry: 'Try again',
		unavailable: 'This game is not available yet.',
		setupFailed: 'Could not load game packs. Please try again.',
		previewFailed: 'Could not load this game pack. Please try again.',
		createFailed: 'Could not create the lobby. Please try again.',
		creating: 'Creating lobby...',
		empty: 'No game packs are available.',
		trivia: {
			title: 'Trivia',
			description: 'Pick a quiz pack and play with a host or let the game run the show.',
			caption: 'Quiz packs'
		},
		calorieGuessing: {
			title: 'Calorie Guessing',
			description: 'Guess calories or choose the product with more energy.',
			caption: 'Guess the calories'
		},
		priceGuessing: {
			title: 'Price Guessing',
			description: 'Guess the prices of real-world items in rounds generated from data.',
			caption: 'Guess the price'
		}
	},
	home: {
		title: 'Game Night',
		subtitle: 'Quizzes and party games for everyone.',
		create: 'Create',
		join: 'Join',
		joinTitle: 'Join a game',
		codeHint: 'Type the code shown on the TV',
		hostTitle: 'Or host one on this screen',
		myGames: 'My games',
		myGamesHint: 'Your saved games'
	},
	create: {
		title: 'Create Game',
		subtitle: 'Pick a game pack, review it, and choose whether a host phone runs the show.',
		games: 'Games',
		whoRuns: 'Who runs the game',
		runsItself: 'Runs itself',
		hostOnPhone: 'Host on a phone',
		createLobby: 'Create lobby',
		questions: (count: number) => `${count} ${count === 1 ? 'question' : 'questions'}`
	},
	join: {
		title: 'Join Game',
		subtitle: 'Set your player profile, then enter the 5-letter lobby code.',
		avatar: 'Avatar',
		playerFallback: 'Player',
		preset: 'Preset',
		random: 'Random',
		changeAvatar: 'Tap to change avatar',
		name: 'Name',
		namePlaceholder: 'Your name',
		useCameraPhoto: 'Use Camera / Photo',
		uploading: 'Uploading...',
		useThisPhoto: 'Use this photo',
		customAvatarReady: 'Custom avatar ready for your next join.',
		joinCode: 'Join Code',
		couldNotJoinGame: 'Could not join game.',
		couldNotPrepareAvatar: 'Could not prepare avatar image.',
		couldNotUploadAvatar: 'Could not upload avatar.',
		joinAction: 'Join'
	},
	definitions: {
		title: 'Game library',
		search: 'Search',
		newGame: 'New game',
		host: 'Host',
		importGame: 'Import a game (.zip)',
		exportGame: (title: string) => `Export ${title}`,
		you: 'You',
		builtIn: 'Built-in',
		nothingFound: 'Nothing found',
		subtitle:
			'Browse your saved games and jump into the editor when you want to create or update one.',
		noDefinitionsYet: 'No Games Yet',
		newDefinitionTitle: 'New Game',
		editDefinitionTitle: 'Edit Game',
		couldNotLoadDefinitions: 'Could not load games.',
		couldNotLoadDefinition: (definitionId: string) => `Could not load game "${definitionId}".`,
		cannotEditDefinition: 'You do not have permission to edit this game.',
		definitionSaved: 'Game saved.',
		couldNotSaveDefinition: 'Could not save game.',
		definitionExported: 'Game exported.',
		couldNotExportDefinition: 'Could not export game.',
		saveBeforeExport: 'Save this game before exporting it.',
		definitionImported: 'Game imported.',
		couldNotImportDefinition: 'Could not import game.',
		deleteDefinition: 'Delete Game',
		couldNotDeleteDefinition: 'Could not delete game.',
		deleteDefinitionMessage: 'This game will be permanently deleted.',
		visibility: 'Visibility',
		visibilityPublic: 'Public',
		visibilityLoginRequired: 'Login required',
		visibilityPrivate: 'Private',
		signInToCreate: 'Log in to create and edit games.',
		untitledDefinition: 'Untitled Game',
		newDefinitionBreadcrumb: 'New Game',
		editDefinitionBreadcrumb: 'Edit Game'
	},
	admin: {
		title: 'Admin Stats',
		subtitle: 'Completed game summaries and aggregate diagnostics.',
		completedGames: 'Completed Games',
		couldNotLoadStats: 'Could not load game stats.',
		accessDenied: 'Admin access required.',
		noStatsYet: 'No completed game stats yet.',
		game: 'Game',
		definition: 'Game Pack',
		finished: 'Finished',
		finishedFrom: 'Finished From',
		finishedTo: 'Finished To',
		players: 'Players',
		steps: 'Questions',
		hostMode: 'Host Mode',
		scoreboard: 'Scoreboard',
		answers: 'Answers',
		buzzers: 'Buzzers',
		reactions: 'Reactions',
		totalSubmissions: 'Submissions',
		reviewed: 'Reviewed',
		correctWrong: 'Correct / Wrong',
		averageAccuracy: 'Average Accuracy',
		buzzCount: 'Buzzes',
		fastestBuzz: 'Fastest',
		medianBuzz: 'Median',
		closeCalls: 'Close Calls',
		totalReactions: 'Total Reactions',
		mostUsedReaction: 'Most Used',
		allHostModes: 'All host modes',
		hostEnabled: 'Host enabled',
		hostless: 'Hostless',
		filter: 'Filter',
		clear: 'Clear'
	},
	hostView: {
		hostLobbyTitle: 'Host Lobby',
		joinCode: 'Join code',
		joinQrAlt: 'QR code for the player join page',
		hostMode: 'Host mode'
	},
	gameplay: {
		waitingActions: {
			answer: (name: string) => `Waiting for ${name} to answer`,
			vote: (name: string) => `Waiting for ${name} to vote`,
			buzzer: (name: string) => `Waiting for ${name} to buzz`,
			ready: (name: string) => `Waiting for ${name} to be ready`,
			continue: (name: string) => `Waiting for ${name} to continue`,
			write: (name: string) => `Waiting for ${name} to write prompts`,
			draw: (name: string) => `Waiting for ${name} to finish drawing`
		},
		hostControllerTitle: 'Host Controller',
		playerControllerTitle: 'Player Controller',
		startGame: 'Start Game',
		stage: 'Stage',
		autoplay: 'Autoplay',
		buzzer: 'Buzzer',
		stepClosed: 'This question is closed.',
		submitAnswer: 'Submit Answer',
		dragOrderItem: 'Drag item',
		moveOrderItemUp: 'Move item up',
		moveOrderItemDown: 'Move item down',
		mapAnswer: 'Map Answer',
		submitDrawing: 'Submit Drawing',
		undoDrawingStroke: 'Undo stroke',
		redoDrawingStroke: 'Redo stroke',
		drawingLimitWarning: (strokes: number, maxStrokes: number, points: number, maxPoints: number) =>
			`Large drawing: ${strokes}/${maxStrokes} strokes · ${points}/${maxPoints} points`,
		drawingLimitExceeded: (
			strokes: number,
			maxStrokes: number,
			points: number,
			maxPoints: number
		) =>
			`Drawing is too large: ${strokes}/${maxStrokes} strokes · ${points}/${maxPoints} points. Clear or simplify it before submitting.`,
		submissionRejected: {
			invalid_drawing:
				'That drawing was too large or invalid. Please simplify it and submit again.',
			invalid_submission: 'That answer could not be submitted. Please try again.',
			duplicate_submission: 'Your answer is already submitted.',
			step_closed: 'This question has closed. New answers are disabled.'
		},
		eraser: 'Eraser',
		clearDrawing: 'Clear',
		brushSize: 'Brush size',
		drawingColor: (color: string) => `Drawing color ${color}`,
		drawingVoteRubric: 'Rubric',
		roundNumber: (round: number) => `Round ${round}`,
		organizerControls: 'Organizer controls',
		hostControls: 'Host Controls',
		answered: 'answered',
		previous: 'Previous',
		next: 'Next',
		showAnswer: 'Show Answer',
		pauseMedia: 'Pause Media',
		resumeMedia: 'Resume Media',
		reject: 'Reject',
		lockedOut: 'Locked out',
		reveal: 'Reveal',
		reviewed: 'Reviewed',
		reactionBarTitle: 'Reaction Spam',
		chooseReaction: 'Choose reaction',
		sendSelectedReaction: (reaction: string) => `Send ${reaction}`,
		reactionBurstOverlayLabel: 'Live audience reactions',
		reactionLabels: {
			laugh: 'Laugh reaction',
			fire: 'Fire reaction',
			clap: 'Clap reaction',
			shock: 'Shock reaction',
			poop: 'Poop reaction',
			vomit: 'Vomit reaction'
		}
	},
	timer: {
		timeRemaining: 'Time remaining'
	},
	finale: {
		title: 'Final Results',
		bestMoments: 'Best moments from the match',
		place: (place: number) => `Place #${place}`,
		noStatsYet: 'No Stats Yet',
		finished: 'Finished',
		statLabels: {
			most_correct: 'Most correct',
			most_wrong: 'Most wrong',
			fastest_buzz: 'Fastest buzz',
			highest_accuracy: 'Sharpest shooter',
			team_correct: 'Team effort',
			reaction_variety: 'All the feels',
			photo_finish: 'Photo finish',
			shared_crown: 'Shared crown',
			most_reactions: 'Reaction champion',
			signature_reaction: 'Signature Reaction',
			game_mood: 'Game Mood'
		},
		room: 'The whole room',
		accuracyDetail: (correct: number, total: number) => `${correct} of ${total} correct`,
		statUnits: {
			seconds: 'seconds',
			percent: 'accuracy',
			reactions: 'reactions',
			uses: 'uses',
			answers: 'correct answers',
			reaction_types: 'reaction types',
			points: 'points apart',
			champions: 'champions'
		},
		reactionStatUnits: {
			reactions: 'reactions',
			uses: 'uses'
		},
		reactionSignatureHeadlines: {
			laugh: (players: string) => `${players} could not stop laughing.`,
			fire: (players: string) => `${players} kept setting the room on fire.`,
			clap: (players: string) => `${players} led the official hype squad.`,
			shock: (players: string) => `${players} spent the game in shock.`,
			poop: (players: string) => `${players} brought chaotic bathroom energy.`,
			vomit: (players: string) => `${players} felt the most nauseous.`
		},
		reactionMoodHeadlines: {
			laugh: 'The room could not keep it together 😂',
			fire: 'The room was on fire 🔥',
			clap: 'The room became its own hype squad 👏',
			shock: 'The room spent the game in shock 😱',
			poop: 'The room chose chaos 💩',
			vomit: 'The vibes were medically concerning 🤮'
		}
	},
	editor: {
		detailsTitle: 'Game Details',
		detailsSubtitle: 'Edit the description and other game-wide settings.',
		closeConfirmation: 'Close confirmation',
		closeDefinitionDetails: 'Close game details',
		closeRoundEditor: 'Close round editor',
		closeDisplayPreview: 'Close display preview',
		closeShortcutHelp: 'Close shortcut help',
		closeStepTemplatePicker: 'Close question type picker',
		description: 'Description',
		descriptionPlaceholder: 'What kind of experience should hosts expect?',
		showAdvanced: 'Show Advanced',
		hideAdvanced: 'Hide Advanced',
		definitionId: 'Game id',
		definitionIdFixed: 'Game id is fixed after creation',
		roundName: 'Round name',
		roundTitlePlaceholder: 'Round title',
		roundId: 'Round id',
		displayPreview: 'Display Preview',
		displayPreviewHelp: 'This uses the same big-screen question renderer as the live host display.',
		displayPreviewModeDisplay: 'Display',
		displayPreviewModeController: 'Controller',
		controllerPreview: 'Controller Preview',
		editorShortcuts: 'Editor Shortcuts',
		editorShortcutsHelp: 'These shortcuts work while the game editor is active.',
		stepSorter: 'Question Sorter',
		noStepsInRound:
			'No questions in this round yet. Drop one here or use New Question while this round is selected.',
		newRound: 'New Round',
		newStep: 'New Question',
		definitionDetails: 'Game Details',
		saving: 'Saving...',
		exportDefinition: 'Export',
		exportingDefinition: 'Exporting...',
		importDefinition: 'Import',
		importingDefinition: 'Importing...',
		chooseStepType: 'Choose A Question Type',
		chooseStepTypeHelp: 'Start with a question layout that matches how this slide should play.',
		mainScreen: 'Main Screen',
		mainScreenHelp:
			'Everything the audience sees first: question text, supporting copy, and media.',
		stepTitle: 'Title',
		stepTitlePlaceholder: 'Question title',
		body: 'Body',
		bodyPlaceholder: 'Optional supporting text on the big screen',
		stepId: 'Question id',
		questionMedia: 'Question media',
		questionMediaHelp:
			'Add an image, audio clip, or video to support the question on the main screen.',
		mediaTypeImageHelp: 'Reveal a still image on the main screen.',
		mediaTypeAudioHelp: 'Play an audio clue or sound effect.',
		mediaTypeVideoHelp: 'Show a video clip during the question.',
		removeMedia: 'Remove Media',
		addMedia: 'Add Media',
		loopMedia: 'Loop media',
		loopMediaHelp: 'Useful for short ambient clips and repeatable audio.',
		autoplayVideo: 'Autoplay video',
		autoplayVideoHelp: 'Start the video automatically when the question opens.',
		hideYouTubeTitle: 'Hide YouTube title',
		hideYouTubeTitleHelp: 'Cover the top edge of embedded YouTube videos on the main screen.',
		sourceUrl: 'Source URL',
		sourceUrlPlaceholder: '/api/v1/media/...',
		videoSourceUrlPlaceholder: '/api/v1/media/... or https://youtu.be/...',
		videoSourceHelp: 'Use a direct video URL, an uploaded file, or a YouTube link.',
		uploadFile: 'Upload file',
		uploadingMedia: 'Uploading media...',
		previewHelp: 'Add a media URL or upload a file to preview it here.',
		zoomStart: 'Start zoom',
		zoomStartHelp: 'Optional zoom level to begin from before the image pulls back.',
		zoomOriginX: 'Zoom focus X',
		zoomOriginXHelp: 'Optional horizontal focus point as a percentage from the left.',
		zoomOriginY: 'Zoom focus Y',
		zoomOriginYHelp: 'Optional vertical focus point as a percentage from the top.',
		zoomFocusPreviewHelp: 'Click the preview to place the zoom focus point.',
		resetZoomDefaults: 'Use default zoom',
		zoomFocusPreviewCaption:
			'The marker shows the zoom focal point used at the start of the reveal.',
		blurAmount: 'Blur amount',
		blurAmountHelp:
			'Scales with the displayed image size so small previews and large screens feel consistent.',
		blurCircleStartSize: 'Start circle size',
		blurCircleStartSizeHelp:
			'Relative to the displayed image; the circle grows to cover most of the image by the end.',
		blurCircleBackground: 'Circle reveal background',
		blurCircleBackgroundBlur: 'Blurred image',
		blurCircleBackgroundSolid: 'Solid color',
		blurCircleBackgroundColor: 'Background color',
		blurRevealCurve: 'Unblur speed curve',
		blurRevealCurveHelp: 'Maps linear timer progress to the blur removal speed.',
		blurCircleRevealCurve: 'Circle growth curve',
		blurCircleRevealCurveHelp: 'Maps linear timer progress to the circle radius growth.',
		zoomRevealCurve: 'Zoom speed curve',
		zoomRevealCurveHelp: 'Maps linear timer progress to the zoom-out speed.',
		resetRevealCurve: 'Reset curve',
		howPlayersAnswer: 'How Players Answer',
		howPlayersAnswerHelp:
			'Choose the interaction first, then configure the prompt and any options players will see.',
		recommendedScoring: 'Recommended scoring',
		inputPrompt: 'Input prompt',
		inputPromptPlaceholder: 'What should players do?',
		placeholder: 'Placeholder',
		placeholderHelp: 'Optional helper text inside the input',
		minValue: 'Min value',
		maxValue: 'Max value',
		sliderStep: 'Slider step',
		mapLockedArea: 'Locked map area',
		mapLockedAreaHelp: 'Move and zoom the map to define the area players can use.',
		mapCombinedEditorHelp:
			'Configure the locked area, correct point, and scoring radiuses together in the scoring section.',
		mapPlayerBaseLayer: 'Player map style',
		mapPlayerBaseLayerHelp: 'This style is used while players answer. The reveal still uses OSM.',
		mapBaseLayerOsm: 'OSM with labels',
		mapBaseLayerLightNoLabels: 'Simplified without labels',
		mapPreviewPlayerBaseLayer: 'Hold to preview player map',
		mapApplyCurrentView: 'Use current view as locked area',
		mapCurrentViewUnsaved: 'Current map view is not saved as the player area yet.',
		mapCurrentViewSaved: 'Dashed rectangle shows the saved player area.',
		mapCorrectPoint: 'Correct location',
		mapCorrectPointHelp: 'Click the map to place the correct point.',
		mapScoringMode: 'Map scoring mode',
		mapScoringBands: 'Radius bands',
		mapScoringLinear: 'Smooth decay',
		mapMaxPoints: 'Max points',
		mapFullCreditDistance: 'Full credit distance (m)',
		mapZeroDistance: 'Zero points distance (m)',
		mapBands: 'Scoring bands',
		addMapBand: 'Add band',
		removeMapBand: 'Remove band',
		mapBandDistance: 'Distance (m)',
		mapBandLabel: 'Label',
		mapStreetPreset: 'Street scale',
		mapCityPreset: 'City scale',
		mapCountryPreset: 'Country scale',
		itemsToOrder: 'Items to order',
		answerChoices: 'Answer choices',
		selectableAnswers: 'Selectable answers',
		itemsToOrderHelp: 'These are the items players will arrange.',
		selectableAnswersHelp: 'These are the options players can choose from.',
		addOption: 'Add Option',
		correct: 'Correct',
		removeOption: 'Remove',
		points: 'Points',
		scoringAndCorrectAnswer: 'Scoring & Correct Answer',
		scoringHelp: 'Choose how this question awards points and what counts as correct.',
		correctOrderHelp: 'Drag these answer options into the correct order.',
		dragOrderItem: 'Drag item',
		moveOrderItemUp: 'Move item up',
		moveOrderItemDown: 'Move item down',
		correctNumber: 'Correct number',
		correctAnswerRubric: 'Correct answer / rubric',
		configurePointsAboveHelp:
			'Each checked option awards its configured points. Negative values subtract points.',
		hostReviewedHelp:
			'Submissions are reviewed by the host during the game. Add an optional correct answer or rubric to show on the host screen.',
		displayOnlyHelp: 'This slide is display-only or reviewed outside the automatic scoring flow.',
		scoringSummary: 'Scoring summary',
		exactNumberSummary: 'Only the exact number scores.',
		closestNumberSummary:
			'Nearest numeric answer wins the main points. Optional bands can award partial points.',
		numberBands: 'Tolerance bands',
		numberBandsHelp:
			'Players within a band get its points unless they are the closest answer winner.',
		addNumberBand: 'Add band',
		removeNumberBand: 'Remove band',
		numberBandDistance: '+/- distance',
		numberBandLabel: 'Label',
		configureScoresAbove: 'Configure scores in the option list above',
		markCorrectOption: 'Mark the correct option in the answer list',
		markCorrectOptionHelp: 'Use the “Correct” radio control beside the right answer choice.',
		hostDecidesCorrectness: 'Host decides correctness live',
		expectedAnswerPlaceholder: 'Enter the expected answer',
		acceptedAnswers: 'Accepted answers',
		addAcceptedAnswer: 'Add answer',
		removeAcceptedAnswer: 'Remove',
		typoTolerance: 'Typo tolerance',
		typoToleranceHelp: 'Maximum Levenshtein distance accepted for typed answers.',
		noAnswerRequired: 'No answer required',
		timer: 'Timer',
		timerHelp: 'Set the pace of the question and decide whether it should close automatically.',
		timerEnabled: 'Enable timer',
		timerEnabledHelp: 'Show a countdown for this question.',
		timerSeconds: 'Timer seconds',
		resetPreviewTimer: 'Reset timer',
		enforcedTimer: 'Enforced timer',
		enforcedTimerHelp: 'Automatically close the question when the countdown reaches zero.',
		hostControls: 'Host Controls',
		hostControlsHelp:
			'Decide what the host can reveal and how much manual control they keep during play.',
		revealAnswers: 'Reveal answers',
		revealAnswersHelp: 'Allow the host to reveal the answer on screen.',
		showSubmissions: 'Show submissions',
		showSubmissionsHelp: 'Let the host inspect player answers live.',
		customPoints: 'Custom points',
		customPointsHelp: 'Allow the host to award a custom score during review.',
		sectionNavigation: [
			{ id: 'main-screen', label: 'Main Screen', icon: 'fluent:desktop-16-filled' },
			{
				id: 'player-answer',
				label: 'How Players Answer',
				icon: 'fluent:people-community-16-filled'
			},
			{ id: 'scoring', label: 'Scoring', icon: 'fluent:checkmark-circle-16-filled' },
			{ id: 'timer', label: 'Timer', icon: 'fluent:timer-16-filled' },
			{ id: 'host-controls', label: 'Host Controls', icon: 'fluent:person-settings-16-filled' }
		],
		shortcutGroups: [
			{
				title: 'Navigation',
				items: [
					{ keys: 'Alt + ArrowUp', label: 'Previous Question' },
					{ keys: 'Alt + ArrowDown', label: 'Next Question' }
				]
			},
			{
				title: 'Editing',
				items: [
					{ keys: 'Cmd/Ctrl + S', label: 'Save Game' },
					{ keys: 'Cmd/Ctrl + Z', label: 'Undo' },
					{ keys: 'Cmd/Ctrl + Y', label: 'Redo' },
					{ keys: 'Cmd/Ctrl + Shift + A', label: 'Add Question After' },
					{ keys: 'Cmd/Ctrl + ,', label: 'Toggle Advanced Fields' },
					{ keys: 'Cmd/Ctrl + Backspace/Delete', label: 'Delete Question' }
				]
			},
			{
				title: 'View',
				items: [
					{ keys: 'Cmd/Ctrl + Shift + P', label: 'Preview' },
					{ keys: '?', label: 'Open Shortcut Help' }
				]
			}
		],
		headerActionLabels: {
			previousStep: 'Previous Question',
			nextStep: 'Next Question',
			deleteStep: 'Delete Question',
			shortcuts: 'Shortcuts',
			addStepAfter: 'Add Question After'
		},
		templateMeta: {
			trivia: {
				label: 'Trivia',
				description: 'Classic one-correct-answer multiple-choice question.',
				prompt: 'Pick the correct answer',
				options: ['Option 1', 'Option 2', 'Option 3', 'Option 4']
			},
			multiple_choice: {
				label: 'Multiple Choice',
				description: 'Select one or more answers with per-option scoring.',
				prompt: 'Select all that apply',
				options: ['Option 1', 'Option 2', 'Option 3', 'Option 4']
			},
			closest_guess: {
				label: 'Closest Guess',
				description: 'Players estimate a number and nearest answer wins.',
				prompt: 'Enter your best guess',
				placeholder: '0'
			},
			exact_number: {
				label: 'Exact Number',
				description: 'Only the exact numeric answer scores.',
				prompt: 'Enter the exact number',
				placeholder: '0'
			},
			ordering: {
				label: 'Ordering',
				description: 'Players must arrange items into the correct order.',
				prompt: 'Arrange these in the correct order',
				options: ['Item 1', 'Item 2', 'Item 3']
			},
			map_point: {
				label: 'Map Point',
				description: 'Players place one guess on a locked map.',
				prompt: 'Place your guess on the map'
			},
			open_answer: {
				label: 'Open Answer',
				description: 'Players type a short answer that is checked exactly.',
				prompt: 'Type your answer',
				placeholder: 'Enter answer'
			},
			host_judged: {
				label: 'Host Judged',
				description: 'Collect answers and let the host review them live.',
				prompt: 'Type your answer',
				placeholder: 'Enter answer'
			},
			buzzer: {
				label: 'Buzzer',
				description: 'Fastest player buzzes in and answers verbally.',
				prompt: 'Buzz in when ready'
			},
			blank: {
				label: 'Blank',
				description: 'Start from a safe default and customize everything yourself.',
				prompt: '',
				placeholder: ''
			}
		},
		inputKinds: {
			text: {
				label: 'Free Text',
				description: 'Players type a written answer in their own words.'
			},
			number: {
				label: 'Number Guess',
				description: 'Players submit a number, either exact or closest wins.'
			},
			ordering: {
				label: 'Order Items',
				description: 'Players arrange items into the right sequence.'
			},
			radio: {
				label: 'Single Choice',
				description: 'Players pick one option from a list.'
			},
			checkbox: {
				label: 'Multiple Choice',
				description: 'Players can select several options, with optional weighting.'
			},
			map: {
				label: 'Map Point',
				description: 'Players select one location inside a locked map area.'
			},
			drawing: {
				label: 'Drawing',
				description: 'Players draw a quick doodle on their phone.'
			},
			buzzer: {
				label: 'Buzzer',
				description: 'Players race to buzz in before answering live.'
			},
			none: {
				label: 'No Player Input',
				description: 'Use the slide for reveal-only or host-led moments.'
			}
		},
		evaluations: {
			none: {
				label: 'No Scoring',
				description: 'Show the question without collecting or grading player answers.'
			},
			host_judged: {
				label: 'Host Judged',
				description: 'The host decides whether answers are correct during play.'
			},
			exact_text: {
				label: 'Exact Match',
				description: 'Players can match accepted answers, with optional typo tolerance.'
			},
			exact_number: {
				label: 'Exact Number',
				description: 'Only the precise numeric answer scores.'
			},
			closest_number: {
				label: 'Closest Wins',
				description: 'Nearest number gets the points.'
			},
			ordering_match: {
				label: 'Correct Order',
				description: 'Players score by matching the intended sequence.'
			},
			multi_select_weighted: {
				label: 'Weighted Choices',
				description: 'Each selected option adds or subtracts points.'
			},
			map_distance: {
				label: 'Map Distance',
				description: 'Closer map guesses earn more points.'
			},
			favorite_vote: {
				label: 'Favorite Vote',
				description: 'Players vote for one anonymous drawing; each vote awards points.'
			}
		},
		health: {
			missingTitle: 'Title missing',
			missingOptions: 'Needs at least 2 options',
			missingAnswer: 'Correct answer missing',
			hostlessSkipped: 'Hostless games will skip this question',
			hostlessMissingAnswer:
				'Hostless games will skip this question because it has no auto-evaluable answer',
			hostlessCheckboxReview:
				'Hostless games will skip checkbox questions that still require host review',
			missingMedia: 'Media source missing',
			missingTimer: 'Timer not set'
		},
		imageReveal: {
			none: { label: 'none', description: 'Show the image as-is.' },
			blur_to_clear: {
				label: 'blur to clear',
				description: 'Start blurred and sharpen over time.'
			},
			blur_circle: {
				label: 'blur circle',
				description: 'Reveal the image through a moving spotlight.'
			},
			zoom_out: { label: 'zoom out', description: 'Start zoomed in and pull back.' }
		},
		slide: 'Slide',
		untitledStep: 'Untitled question',
		moveRoundUp: (round: string) => `Move ${round} up`,
		moveRoundDown: (round: string) => `Move ${round} down`,
		editRound: (round: string) => `Edit ${round}`,
		deleteRound: (round: string) => `Delete ${round}`,
		history: {
			confirmUndoTitle: 'Confirm undo',
			confirmUndoLabel: 'Undo',
			confirmUndoMessage: (description: string) =>
				`The last edit was made over a minute ago. Change: ${description}. Undo this change?`,
			fallbackRoundLabel: (index: number) => `Round ${index}`,
			fallbackStepLabel: (index: number) => `Slide ${index}`,
			editedDefinitionTitle: (before: string, after: string) =>
				`Edited game title from "${before}" to "${after}"`,
			editedDefinitionDescription: 'Edited game description',
			changedDefinitionVisibility: (visibility: string) =>
				`Changed game visibility to ${visibility}`,
			addedRound: 'Added a round',
			removedRound: 'Removed a round',
			editedRoundTitle: (before: string, after: string) =>
				`Edited round title from "${before}" to "${after}"`,
			editedRoundId: (before: string, after: string) =>
				`Edited round id from "${before}" to "${after}"`,
			addedStep: (roundLabel: string) => `Added a question to ${roundLabel}`,
			removedStep: (roundLabel: string) => `Removed a question from ${roundLabel}`,
			editedStepId: (stepLabel: string) => `Edited question id for "${stepLabel}"`,
			editedStepTitle: (before: string, after: string) =>
				`Edited question title from "${before}" to "${after}"`,
			editedStepBody: (stepLabel: string) => `Edited content for "${stepLabel}"`,
			editedStepMedia: (stepLabel: string) => `Edited media for "${stepLabel}"`,
			editedStepPlayerInput: (stepLabel: string) => `Edited player input for "${stepLabel}"`,
			editedStepScoring: (stepLabel: string) => `Edited scoring for "${stepLabel}"`,
			editedStepTimer: (stepLabel: string) => `Edited timer for "${stepLabel}"`,
			editedStepHostBehavior: (stepLabel: string) => `Edited host behavior for "${stepLabel}"`,
			editedDefinition: 'Edited game'
		},
		deleteRoundTitle: (label: string) => `Delete ${label}?`,
		deleteRoundMessage: 'This round and all of its questions will be removed from the game.',
		deleteRoundConfirm: 'Delete Round',
		deleteStepTitle: (label: string) => `Delete ${label}?`,
		deleteStepMessage:
			'This question will be removed from the game and cannot be recovered from the editor.',
		deleteStepConfirm: 'Delete Question'
	},
	error: {
		pageTitle: 'Error',
		notFound: 'This page doesn’t exist',
		other: 'Something went wrong',
		home: 'Go to the start page'
	}
} as const);

export type Messages = typeof en;

const et: Messages = {
	tv: {
		questionOf: (number, total) => `Küsimus ${number}/${total}`,
		topicOf: (number, total) => `Teema ${number}/${total}`,
		roundOf: (number, total) => `Voor ${number}/${total}`,
		countOf: (count, total) => `${count}/${total}`,
		answerReveal: 'Õige vastus',
		results: 'Tulemused',
		paused: 'Paus',
		votingSoon: 'Kohe hääletame',
		answered: 'vastas',
		voted: 'hääletas',
		ready: 'valmis',
		gotItRight: 'vastas õigesti',
		thisQuestion: 'See küsimus',
		votes: 'Hääled',
		closestWins: 'Lähim võidab',
		onlyDrawing: 'Ainult üks joonistus',
		noVotes: 'Hääli polnud · punktid jagati',
		noDrawings: 'Joonistusi pole',
		closestPin: 'Lähim nööpnõel',
		noPin: 'Vastamata',
		offBy: (distance) => `Vahe ${distance}`,
		range: (min, max) => `${min} kuni ${max}`,
		dropPin: 'Märgi koht telefonis',
		buzz: 'Vajuta!',
		buzzersClosed: 'Summerid on kinni',
		nobodyBuzzed: 'Keegi pole veel vajutanud',
		answersOutLoud: 'vastab valjusti',
		playSound: 'Mängi heli',
		pauseSound: 'Peata heli',
		join: 'Võta telefon ja liitu',
		goTo: 'Ava',
		orScan: 'Või skanni koodi',
		players: 'Mängijad',
		hostStarts: 'Ootame mängujuhti',
		playerStarts: (name) => `${name} alustab mängu`,
		standings: 'Edetabel',
		finalResults: 'Lõpptulemused',
		bestMoments: 'Parimad hetked',
		movedUp: 'Tõusis',
		writePrompts: 'Kirjuta teema ja ootamatu pööre',
		plotTwist: 'Ootamatu pööre',
		topic: 'Teema'
	},
	phone: {
		place: (place) => `${place}.`,
		yourPlace: (place) => `${place} koht`,
		yourPoints: (points) => `${points} punkti`,
		pts: 'p',
		timeLeft: 'Aega jäänud',
		lockIn: 'Kinnita',
		lockedIn: 'Kinnitatud',
		changeAnswer: 'Muuda vastust',
		send: 'Saada',
		done: 'Valmis',
		nextDrawing: 'Järgmine pilt',
		timeUp: 'Aeg sai läbi',
		right: 'Õige!',
		notThisTime: 'Seekord mitte',
		lookAtTv: 'Vaata telerit',
		movedTo: 'nüüd',
		buzz: 'VAJUTA',
		youreFirst: 'Oled esimene!',
		sayAnswer: 'Ütle vastus',
		isAnswering: (name) => `${name} vastab`,
		lockedOut: 'Sel korral enam ei saa',
		getReady: 'Ole valmis',
		youreIn: 'Oled mängus',
		start: 'Alusta mängu',
		needPlayers: (count) => `Vaja on ${count} mängijat`,
		youWon: 'Sina võitsid!',
		gameOver: 'Mäng läbi',
		next: 'Edasi',
		ready: 'Valmis',
		notReady: 'Pole valmis',
		less: 'Vähem',
		more: 'Rohkem',
		erase: 'Kustuta viimane number',
		minusSign: 'Miinus',
		answer: 'Sinu vastus',
		vote: 'Hääleta',
		yours: 'Sinu oma',
		drawing: (letter) => `Joonistus ${letter}`,
		thinBrush: 'Peenike pintsel',
		mediumBrush: 'Keskmine pintsel',
		thickBrush: 'Jäme pintsel',
		topicToDraw: 'Mida joonistada',
		topicExample: 'Päev rannas…',
		twistToVote: 'Mille järgi hääletada',
		twistExample: 'Läheb kõige tõenäolisemalt untsu…',
		cantVote: 'Seekord sa ei hääleta',
		endNow: 'Lõpetamiseks puuduta uuesti'
	},
	hostPhone: {
		round: (round) => `Voor ${round}`,
		answeredBy: (count, total) => `${count}/${total}`,
		stillWaiting: 'Ootame veel',
		stopAnswers: 'Lõpeta vastamine',
		showAnswer: 'Näita vastust',
		startVote: 'Alusta hääletust',
		showVotes: 'Näita hääli',
		nextQuestion: 'Järgmine küsimus',
		nextRound: 'Järgmine voor',
		finalResults: 'Lõpptulemused',
		checkAnswers: 'Vaata vastused üle',
		openBuzzers: 'Ava summerid',
		closeBuzzers: 'Sulge summerid',
		back: 'Tagasi',
		restart: 'Uuesti',
		scores: 'Punktid',
		hideScores: 'Peida punktid',
		points: 'Muuda',
		pause: 'Peata',
		play: 'Mängi',
		restartClip: 'Alusta klippi algusest',
		volume: 'Helitugevus',
		buzzed: (name) => `${name} vajutas`,
		wrong: 'Vale',
		right: 'Õige',
		showOnTv: (name) => `Näita teleris: ${name}`,
		step: 'Mitu punkti lisada või võtta',
		addTo: (points, name) => `Lisa ${points}: ${name}`,
		takeFrom: (points, name) => `Võta ${points}: ${name}`,
		scoreAgain: 'Arvuta punktid uuesti',
		showFinale: 'Näita võitjat',
		replayFinale: 'Algusest',
		autoplay: 'Automaatne'
	},
	drawingMashup: {
		title: 'Joonistussegadus',
		description: 'Kirjuta teemasid, joonista ja hääleta üllatuslike kriteeriumide järgi.',
		writing: 'Kirjuta ülesanded',
		drawing: 'Joonistamise aeg',
		voting: 'Hääleta üllatuskriteeriumi järgi',
		results: 'Teema tulemused',
		showcase: 'Vaata teoseid',
		criterionReveal: 'Ootamatu pööre!',
		criterionSecret: 'Kriteerium selgub kohe…',
		plotTwist: 'Ootamatu pööre!',
		votingSoon: 'Hääletus algab kohe',
		introProgress: 'Hääletuse alguseni',
		finished: 'Galerii',
		topic: 'Joonistamise teema',
		criterion: 'Hindamiskriteerium',
		writingSeconds: 'Kirjutamise aeg (sekundit)',
		drawingSeconds: 'Aeg ühe joonistuse kohta (sekundit)',
		votingSeconds: 'Hääletamise aeg teema kohta (sekundit)',
		language: 'Valmisteemade keel',
		done: 'Valmis',
		ready: 'Valmis — ootame teisi',
		saving: 'Salvestan…',
		saved: 'Salvestatud',
		unsaved: 'Seadmesse salvestatud; ootame ühendust',
		drawingOf: (n: number, total: number) => `Joonistus ${n}/${total}`,
		moveOn: (n: number) => `Aeg minna edasi ${n}. joonistuse juurde!`,
		commendTopic: 'Kiida teemat (+10)',
		commendCriterion: 'Kiida kriteeriumi (+10)',
		own: 'Sinu joonistus',
		cannotVote: 'Sa ei saa praegu hääletada',
		pause: 'Peata',
		resume: 'Jätka',
		paused: 'Mäng on peatatud',
		advance: 'Lõpeta see etapp',
		confirmAdvance: 'Kas lõpetada etapp kohe? Salvestatud töö esitatakse.',
		progress: 'Valmis mängijaid',
		timeLeft: 'Aega jäänud',
		queue: 'Sinu joonistused',
		waiting: 'Järgi oma seadmes kuvatavaid juhiseid.',
		points: 'punkti',
		votes: 'häält',
		voteCount: (count: number) => `${count} ${count === 1 ? 'hääl' : 'häält'}`,
		artistPoints: 'Joonistuspunktid',
		topicCommendations: 'Teema kiitused',
		criterionCommendations: 'Hindamisaluse kiitused',
		uncontested: 'Esitati ainult üks pilt. Selle autor saab kõik 1000 punkti.',
		no_votes: 'Piltidele ei antud ühtegi häält. 1000 punkti jagatakse võrdselt.',
		empty: 'Selle teema kohta ei esitatud ühtegi pilti. Punkte ei jagata.',
		revealArtists: 'Saame kunstnikega tuttavaks',
		revealVotes: 'Kes kelle poolt hääletas?',
		revealPoints: 'Jagame 1000 punkti',
		revealBonuses: 'Kiitus ka kirjutajatele',
		revealSummary: 'Tulemused on selgunud!',
		previous: 'Eelmine',
		next: 'Järgmine',
		gallery: 'Joonistuste galerii',
		galleryError: 'Pilti ei saanud laadida. Proovime uuesti…',
		retry: 'Proovi uuesti',
		createFailed: 'Mängu ei saanud luua. Proovi uuesti.',
		error: 'Tegevust ei saanud salvestada. Proovi uuesti.',
		closed: 'See etapp on lõppenud.',
		conflict: 'Mustand muutus teises ühenduses. Salvestatud versioon taastati.',
		incomplete: 'Täida kõik väljad või joonistused enne valmimist.',
		invalid_drawing: 'Pilti ei saanud salvestada. Kontrolli joonistuse piiranguid.',
		invalid_vote: 'See hääl või kiitus ei ole lubatud.',
		forbidden: 'See tegevus pole sulle saadaval.',
		stale: 'Mäng on edasi liikunud. Vaadet värskendati.',
		needs_three_players: 'Vaja on vähemalt 3 ühendatud mängijat.',
		drawing_votes: 'Enim joonistushääli',
		drawing_topic: 'Armastatuimad teemad',
		drawing_criterion: 'Armastatuimad kriteeriumid',
		fallbackTopics: [
			'Pidu',
			'Teekond',
			'Ebatavaline kodu',
			'Elu vee all',
			'Kauge tulevik',
			'Salapärane paik',
			'Tööpäev',
			'Üllatav sõprus',
			'Uus leiutis',
			'Võlumets',
			'Ootamatu külaline',
			'Puhkus'
		],
		fallbackCriteria: [
			'Kõige kaootilisem',
			'Kõige luksuslikum',
			'Kõige tõenäolisemalt nurjuv',
			'Kõige külalislahkem',
			'Kõige salapärasem',
			'Kõige dramaatilisem',
			'Kõige lõõgastavam',
			'Kõige üllatavam',
			'Kõige seikluslikum',
			'Kõige naljakam',
			'Kõige tulevikulisem',
			'Kõige südamlikum'
		]
	},
	common: {
		appName,
		language: 'Keel',
		home: 'Avaleht',
		back: 'Tagasi',
		cancel: 'Loobu',
		close: 'Sulge',
		save: 'Salvesta',
		saveDetails: 'Salvesta detailid',
		saveRound: 'Salvesta voor',
		loading: 'Laadimine...',
		live: 'Otse',
		disconnected: 'Ühendus katkenud',
		on: 'Sees',
		off: 'Väljas',
		host: 'Mängujuht',
		manageDefinitions: 'Mängud',
		adminStats: 'Admini statistika',
		createGame: 'Alusta uut mängu',
		edit: 'Muuda',
		remove: 'Eemalda',
		add: 'Lisa',
		preview: 'Eelvaade',
		rounds: 'Voorud',
		steps: 'küsimust',
		selected: 'Valitud',
		connection: 'Ühendus',
		question: 'Küsimus',
		answerReveal: 'Vastuse näitamine',
		revealedAnswer: 'Näidatud vastus',
		correctAnswer: 'Õige vastus',
		score: 'Skoor',
		pointsWord: 'punkti',
		breadcrumb: 'Leivapuru'
	},
	presentationAudio: {
		title: 'Heli',
		enable: 'Luba heli',
		music: 'Muusika',
		effects: 'Heliefektid',
		personal: 'Isiklikud kinnitused',
		musicVolume: 'Muusika helitugevus',
		effectsVolume: 'Efektide helitugevus'
	},
	theme: {
		appTheme: 'Rakenduse teema',
		gameTheme: 'Mängu teema',
		light: 'Hele',
		dark: 'Tume',
		system: 'Süsteem',
		palette: 'Palett',
		customColors: 'Kohandatud värvid',
		background: 'Taust',
		surface: 'Pind',
		text: 'Tekst',
		primary: 'Põhivärv',
		accent: 'Aktsent',
		resetCustomColors: 'Lähtesta kohandatud värvid'
	},
	auth: {
		login: 'Logi sisse',
		signup: 'Registreeru',
		logout: 'Logi välja',
		email: 'E-post',
		password: 'Parool',
		displayName: 'Kuvatav nimi',
		loginFailed: 'Nende andmetega ei saanud sisse logida.',
		signupFailed: 'Kontot ei saanud luua.',
		needAccount: 'Vajad kontot? Registreeru',
		haveAccount: 'Konto on olemas? Logi sisse'
	},
	calorieGame: {
		title: 'Kalorite arvamine',
		subtitle: 'Arva kalorite hulka või vali suurema energiasisaldusega toode.',
		guess: 'Arva kalorite hulka',
		compare: 'Kummas on rohkem kaloreid?',
		mixed: 'Segamini',
		submit: 'Saada pakkumine',
		captured: 'Toitumisandmed salvestatud',
		revealTime: 'Õige kalorihulga näitamise aeg',
		unavailable:
			'Nende valikute jaoks pole piisavalt tooteid. Proovi lühemat mängu või hiljem uuesti.',
		closenessTitle: 'Kaloripakkumise täpsus',
		closenessDescription: 'Iga mängija saab punkte pakkumise suhtelise erinevuse põhjal.',
		per100g: 'kcal 100 g kohta',
		per100ml: 'kcal 100 ml kohta',
		attribution: 'Tooteandmed ja pildid: Open Food Factsi kaastöölised',
		dataset: 'Laadi andmestik alla (ODbL)',
		imageLicense: 'Piltide litsents (CC BY-SA)',
		selection: 'Eelistatakse Eestis müüdavaid tooteid, vajadusel lisatakse rahvusvahelisi tooteid.'
	},
	priceGame: {
		retailers: {
			rimi: 'Rimi',
			klick: 'Klick',
			tootemaailm: 'Tootemaailm',
			eantiik: 'E-antiik',
			arvutitark: 'Arvutitark',
			reserved: 'Reserved'
		},
		title: 'Hinnaarvamine',
		subtitle: 'Arva päris kaupade hindu või vali, kumb toode on kallim.',
		mode: 'Küsimuste tüüp',
		guess: 'Arva hind',
		compare: 'Kumb on kallim?',
		mixed: 'Mõlemad',
		productRange: 'Kategooriad',
		groceries: 'Toidukaubad',
		electronics: 'Elektroonika',
		furniture: 'Mööbel',
		antiques: 'Antiik ja vanavara',
		clothing: 'Riided',
		questions: 'Küsimusi',
		answerTime: 'Vastamise aeg',
		revealTime: 'Õige hinna näitamise aeg',
		ready: 'Valmis',
		notReady: 'Pole valmis',
		seconds: 'sekundit',
		hostPaced: 'Mängujuhi juhitud',
		automatic: 'Automaatne',
		progression: 'Mängu juhtimine',
		submit: 'Saada hind',
		loading: 'Laen toodete saadavust...',
		unavailable:
			'Nende valikute jaoks pole piisavalt tooteid. Vali lühem mäng või teised kategooriad.',
		loadFailed: 'Toodete saadavust ei saanud laadida.',
		createFailed: 'Mängu ei saanud luua. Proovi uuesti.',
		retry: 'Proovi uuesti',
		captured: 'Hinnad salvestatud',
		noDataset: 'Tooteandmed puuduvad',
		results: 'Vastused ja punktid',
		answer: 'Vastus',
		points: 'Punktid',
		source: 'Vaata toodet',
		imageUnavailable: 'Toote pilt pole saadaval',
		closenessTitle: 'Hinna täpsus',
		closenessDescription:
			'Iga mängija saab punkte vastavalt protsentuaalsele erinevusele salvestatud hinnast.'
	},

	continueGame: {
		title: 'Mängime edasi',
		preparing: 'Uue mängu ettevalmistamine...',
		playAgain: 'Mängi uuesti',
		chooseAnother: 'Vali teine mäng',
		help: 'Mängijad ja liitumiskood jäävad samaks. Uue mängu punktid algavad nullist. Valmista ooteruum ette ja alusta, kui kõik on valmis.',
		prepare: 'Valmista uus mäng ette',
		loadFailed: 'Mängu seadete laadimine ebaõnnestus. Proovi uuesti.',
		missingSettings: 'Algseid seadeid ei salvestatud. Vaata need seaded enne jätkamist üle.',
		archiveFailed:
			'Lõppenud mängu ajalukku salvestamine ebaõnnestus. Tulemused on siin alles; proovi uuesti.',
		changed: 'See ooteruum on juba edasi liikunud. Sünkroonime praeguse mängu.',
		unavailable: 'Nende seadete jaoks ei ole piisavalt sisu. Muuda seadeid või proovi uuesti.',
		failed: 'Uue mängu ettevalmistamine ebaõnnestus. Proovi uuesti.'
	},
	gameCatalog: {
		drawingMashup: {
			title: 'Joonistussegadus',
			description: 'Kirjuta teemasid, joonista ja hääleta üllatuslike kriteeriumide järgi.',
			caption: 'Joonista ja hääleta'
		},
		title: 'Vali mäng',
		available: 'Valmis mängimiseks',
		comingSoon: 'Peagi tulekul',
		loading: 'Laen mänge...',
		loadFailed: 'Mänge ei saanud laadida. Proovi uuesti.',
		retry: 'Proovi uuesti',
		unavailable: 'See mäng pole veel saadaval.',
		setupFailed: 'Mängupakke ei saanud laadida. Proovi uuesti.',
		previewFailed: 'Seda mängupakki ei saanud laadida. Proovi uuesti.',
		createFailed: 'Mängutuba ei saanud luua. Proovi uuesti.',
		creating: 'Loon mängutuba...',
		empty: 'Ühtegi mängupakki pole saadaval.',
		trivia: {
			title: 'Viktoriin',
			description: 'Vali küsimustepakk ja mängi mängujuhiga või lase mängul end juhtida.',
			caption: 'Küsimustepakid'
		},
		calorieGuessing: {
			title: 'Kalorite arvamine',
			description: 'Arva kalorite hulka või vali suurema energiasisaldusega toode.',
			caption: 'Arva kaloreid'
		},
		priceGuessing: {
			title: 'Hinnaarvamine',
			description: 'Arva päris kaupade hindu andmetest loodud voorudes.',
			caption: 'Arva hinda'
		}
	},
	home: {
		title: 'Mänguõhtu',
		subtitle: 'Viktoriinid ja seltskonnamängud kõigile.',
		create: 'Loo',
		join: 'Liitu',
		joinTitle: 'Liitu mänguga',
		codeHint: 'Sisesta teleris olev kood',
		hostTitle: 'Või alusta mängu sellel ekraanil',
		myGames: 'Minu mängud',
		myGamesHint: 'Sinu salvestatud mängud'
	},
	create: {
		title: 'Loo mäng',
		subtitle: 'Vali mängupakk, vaata see üle ja otsusta, kas mängu juhib mängujuhi telefon.',
		games: 'Mängud',
		whoRuns: 'Kes mängu juhib',
		runsItself: 'Ilma mängujuhita',
		hostOnPhone: 'Mängujuht telefoniga',
		createLobby: 'Loo mängutuba',
		questions: (count) => `${count} ${count === 1 ? 'küsimus' : 'küsimust'}`
	},
	join: {
		title: 'Liitu mänguga',
		subtitle: 'Sea oma mängijaprofiil ja sisesta 5-täheline mängu kood.',
		avatar: 'Avatar',
		playerFallback: 'Mängija',
		preset: 'Valmiskujundus',
		random: 'Juhuslik',
		changeAvatar: 'Puuduta avatari muutmiseks',
		name: 'Nimi',
		namePlaceholder: 'Sinu nimi',
		useCameraPhoto: 'Kasuta kaamerat / fotot',
		uploading: 'Laen üles...',
		useThisPhoto: 'Kasuta seda fotot',
		customAvatarReady: 'Kohandatud avatar on järgmiseks liitumiseks valmis.',
		joinCode: 'Liitumiskood',
		couldNotJoinGame: 'Mänguga ei saanud liituda.',
		couldNotPrepareAvatar: 'Avatari pilti ei saanud ette valmistada.',
		couldNotUploadAvatar: 'Avatari ei saanud üles laadida.',
		joinAction: 'Liitu'
	},
	definitions: {
		title: 'Mängud',
		search: 'Otsi',
		newGame: 'Uus mäng',
		host: 'Mängi',
		importGame: 'Impordi mäng (.zip)',
		exportGame: (title) => `Ekspordi ${title}`,
		you: 'Sina',
		builtIn: 'Kaasas',
		nothingFound: 'Midagi ei leitud',
		subtitle: 'Vaata salvestatud mänge ja ava redaktor, kui soovid midagi luua või uuendada.',
		noDefinitionsYet: 'Mänge veel pole',
		newDefinitionTitle: 'Uus mäng',
		editDefinitionTitle: 'Muuda mängu',
		couldNotLoadDefinitions: 'Mängude laadimine ebaõnnestus.',
		couldNotLoadDefinition: (definitionId) => `Mängu "${definitionId}" ei saanud laadida.`,
		cannotEditDefinition: 'Sul pole õigust seda mängu muuta.',
		definitionSaved: 'Mäng salvestatud.',
		couldNotSaveDefinition: 'Mängu ei saanud salvestada.',
		definitionExported: 'Mäng eksporditud.',
		couldNotExportDefinition: 'Mängu ei saanud eksportida.',
		saveBeforeExport: 'Salvesta mäng enne eksportimist.',
		definitionImported: 'Mäng imporditud.',
		couldNotImportDefinition: 'Mängu ei saanud importida.',
		deleteDefinition: 'Kustuta mäng',
		couldNotDeleteDefinition: 'Mängu ei saanud kustutada.',
		deleteDefinitionMessage: 'See mäng kustutatakse jäädavalt.',
		visibility: 'Nähtavus',
		visibilityPublic: 'Avalik',
		visibilityLoginRequired: 'Sisselogimine nõutud',
		visibilityPrivate: 'Privaatne',
		signInToCreate: 'Logi sisse, et mänge luua ja muuta.',
		untitledDefinition: 'Pealkirjata mäng',
		newDefinitionBreadcrumb: 'Uus mäng',
		editDefinitionBreadcrumb: 'Muuda mängu'
	},
	admin: {
		title: 'Admini statistika',
		subtitle: 'Lõpetatud mängude koondandmed ja diagnostika.',
		completedGames: 'Lõpetatud mängud',
		couldNotLoadStats: 'Mängude statistikat ei saanud laadida.',
		accessDenied: 'Vaja on admini õigusi.',
		noStatsYet: 'Lõpetatud mängude statistikat veel pole.',
		game: 'Mäng',
		definition: 'Mängupakk',
		finished: 'Lõppes',
		finishedFrom: 'Lõppes alates',
		finishedTo: 'Lõppes kuni',
		players: 'Mängijaid',
		steps: 'Küsimusi',
		hostMode: 'Mängujuht',
		scoreboard: 'Edetabel',
		answers: 'Vastused',
		buzzers: 'Nupuvajutused',
		reactions: 'Reaktsioonid',
		totalSubmissions: 'Vastuseid',
		reviewed: 'Kontrollitud',
		correctWrong: 'Õige / vale',
		averageAccuracy: 'Keskmine täpsus',
		buzzCount: 'Vajutusi',
		fastestBuzz: 'Kiireim',
		medianBuzz: 'Mediaan',
		closeCalls: 'Napid hetked',
		totalReactions: 'Reaktsioone kokku',
		mostUsedReaction: 'Enim kasutatud',
		allHostModes: 'Kõik režiimid',
		hostEnabled: 'Mängujuhiga',
		hostless: 'Mängujuhita',
		filter: 'Filtreeri',
		clear: 'Tühjenda'
	},
	hostView: {
		hostLobbyTitle: 'Mängujuhi lobby',
		joinCode: 'Liitumiskood',
		joinQrAlt: 'Mängijate liitumislehe QR-kood',
		hostMode: 'Mängujuhi režiim'
	},
	gameplay: {
		waitingActions: {
			answer: (name: string) => `Ootame mängija ${name} vastust`,
			vote: (name: string) => `Ootame mängija ${name} häält`,
			buzzer: (name: string) => `Ootame mängija ${name} nupuvajutust`,
			ready: (name: string) => `Ootame, et ${name} oleks valmis`,
			continue: (name: string) => `Ootame, et ${name} jätkaks`,
			write: (name: string) => `Ootame, et ${name} kirjutaks ülesanded`,
			draw: (name: string) => `Ootame, et ${name} joonistamise lõpetaks`
		},
		hostControllerTitle: 'Mängujuhi kontroller',
		playerControllerTitle: 'Mängija kontroller',
		startGame: 'Alusta mängu',
		stage: 'Etapp',
		autoplay: 'Automaatesitus',
		buzzer: 'Summer',
		stepClosed: 'See küsimus on suletud.',
		submitAnswer: 'Saada vastus',
		dragOrderItem: 'Lohista elementi',
		moveOrderItemUp: 'Liiguta üles',
		moveOrderItemDown: 'Liiguta alla',
		mapAnswer: 'Kaardivastus',
		submitDrawing: 'Saada joonistus',
		undoDrawingStroke: 'Võta joon tagasi',
		redoDrawingStroke: 'Tee joon uuesti',
		drawingLimitWarning: (strokes, maxStrokes, points, maxPoints) =>
			`Suur joonistus: ${strokes}/${maxStrokes} joont · ${points}/${maxPoints} punkti`,
		drawingLimitExceeded: (strokes, maxStrokes, points, maxPoints) =>
			`Joonistus on liiga suur: ${strokes}/${maxStrokes} joont · ${points}/${maxPoints} punkti. Puhasta või lihtsusta seda enne saatmist.`,
		submissionRejected: {
			invalid_drawing: 'See joonistus oli liiga suur või vigane. Lihtsusta seda ja saada uuesti.',
			invalid_submission: 'Seda vastust ei saanud saata. Proovi uuesti.',
			duplicate_submission: 'Sinu vastus on juba saadetud.',
			step_closed: 'See küsimus on suletud. Uusi vastuseid ei saa sisestada.'
		},
		eraser: 'Kustukumm',
		clearDrawing: 'Puhasta',
		brushSize: 'Pintsli suurus',
		drawingColor: (color) => `Joonistusvärv ${color}`,
		drawingVoteRubric: 'Hindamisreegel',
		roundNumber: (round) => `Voor ${round}`,
		organizerControls: 'Korraldaja nupud',
		hostControls: 'Mängujuhi kontrollid',
		answered: 'vastas',
		previous: 'Eelmine',
		next: 'Järgmine',
		showAnswer: 'Näita vastust',
		pauseMedia: 'Peata meedia',
		resumeMedia: 'Jätka meediat',
		reject: 'Lükka tagasi',
		lockedOut: 'Lukustatud välja',
		reveal: 'Näita',
		reviewed: 'Üle vaadatud',
		reactionBarTitle: 'Reaktsioonid',
		chooseReaction: 'Vali reaktsioon',
		sendSelectedReaction: (reaction) => `Saada ${reaction}`,
		reactionBurstOverlayLabel: 'Reaalajas publiku reaktsioonid',
		reactionLabels: {
			laugh: 'Naerureaktsioon',
			fire: 'Tule reaktsioon',
			clap: 'Aplausireaktsioon',
			shock: 'Üllatusreaktsioon',
			poop: 'Kaka reaktsioon',
			vomit: 'Oksereaktsioon'
		}
	},
	timer: {
		timeRemaining: 'Aega järel'
	},
	finale: {
		title: 'Lõpptulemused',
		bestMoments: 'Mängu parimad hetked',
		place: (place) => `Koht #${place}`,
		noStatsYet: 'Statistikat veel pole',
		finished: 'Lõpetatud',
		statLabels: {
			most_correct: 'Enim õigeid',
			most_wrong: 'Enim valesid',
			fastest_buzz: 'Kiireim vajutus',
			highest_accuracy: 'Täpseim vastaja',
			team_correct: 'Meeskonnatöö',
			reaction_variety: 'Kõik emotsioonid',
			photo_finish: 'Napp võit',
			shared_crown: 'Jagatud kroon',
			most_reactions: 'Reaktsioonimeister',
			signature_reaction: 'Tunnusreaktsioon',
			game_mood: 'Mängu meeleolu'
		},
		room: 'Kõik mängijad',
		accuracyDetail: (correct, total) => `${total} vastusest ${correct} õiged`,
		statUnits: {
			seconds: 'sekundit',
			percent: 'täpsus',
			reactions: 'reaktsiooni',
			uses: 'korda',
			answers: 'õiget vastust',
			reaction_types: 'eri reaktsiooni',
			points: 'punkti edumaad',
			champions: 'võitjat'
		},
		reactionStatUnits: {
			reactions: 'reaktsiooni',
			uses: 'korda'
		},
		reactionSignatureHeadlines: {
			laugh: (players) => `${players} ei suutnud naermist lõpetada.`,
			fire: (players) => `${players} pani ruumi põlema.`,
			clap: (players) => `${players} oli ametlik ergutustiim.`,
			shock: (players) => `${players} oli terve mängu šokis.`,
			poop: (players) => `${players} tõi mängu kaootilise energia.`,
			vomit: (players) => `${players} tundis kõige rohkem iiveldust.`
		},
		reactionMoodHeadlines: {
			laugh: 'Ruum ei suutnud naeru tagasi hoida 😂',
			fire: 'Ruum oli leekides 🔥',
			clap: 'Ruum muutus iseenda ergutustiimiks 👏',
			shock: 'Ruum oli terve mängu šokis 😱',
			poop: 'Ruum valis kaose 💩',
			vomit: 'Vibratsioonid olid meditsiiniliselt kahtlased 🤮'
		}
	},
	editor: {
		detailsTitle: 'Mängu detailid',
		detailsSubtitle: 'Muuda kirjeldust ja teisi mängu üldseadeid.',
		closeConfirmation: 'Sulge kinnitus',
		closeDefinitionDetails: 'Sulge mängu detailid',
		closeRoundEditor: 'Sulge vooru muutmine',
		closeDisplayPreview: 'Sulge ekraani eelvaade',
		closeShortcutHelp: 'Sulge otseteede abi',
		closeStepTemplatePicker: 'Sulge küsimuse tüübi valik',
		description: 'Kirjeldus',
		descriptionPlaceholder: 'Millist kogemust võiks mängujuht sellest oodata?',
		showAdvanced: 'Näita täpsemaid valikuid',
		hideAdvanced: 'Peida täpsemad valikud',
		definitionId: 'Mängu id',
		definitionIdFixed: 'Mängu id on pärast loomist fikseeritud',
		roundName: 'Vooru nimi',
		roundTitlePlaceholder: 'Vooru pealkiri',
		roundId: 'Vooru id',
		displayPreview: 'Ekraani eelvaade',
		displayPreviewHelp:
			'See kasutab sama suure ekraani küsimuserenderdajat nagu päris mängujuhi vaade.',
		displayPreviewModeDisplay: 'Ekraan',
		displayPreviewModeController: 'Kontroller',
		controllerPreview: 'Kontrolleri eelvaade',
		editorShortcuts: 'Redaktori otseteed',
		editorShortcutsHelp: 'Need otseteed töötavad siis, kui mängu redaktor on aktiivne.',
		stepSorter: 'Küsimuste järjestaja',
		noStepsInRound:
			'Selles voorus pole veel küsimusi. Lohista üks siia või kasuta valikut Uus küsimus, kui see voor on valitud.',
		newRound: 'Uus voor',
		newStep: 'Uus küsimus',
		definitionDetails: 'Mängu detailid',
		saving: 'Salvestan...',
		exportDefinition: 'Ekspordi',
		exportingDefinition: 'Ekspordin...',
		importDefinition: 'Impordi',
		importingDefinition: 'Impordin...',
		chooseStepType: 'Vali küsimuse tüüp',
		chooseStepTypeHelp: 'Alusta küsimuse paigutusega, mis sobib selle slaidi mänguloogikaga.',
		mainScreen: 'Põhiekraan',
		mainScreenHelp: 'Kõik, mida publik esimesena näeb: küsimuse tekst, toetav sisu ja meedia.',
		stepTitle: 'Pealkiri',
		stepTitlePlaceholder: 'Küsimuse pealkiri',
		body: 'Sisu',
		bodyPlaceholder: 'Valikuline toetav tekst suurele ekraanile',
		stepId: 'Küsimuse id',
		questionMedia: 'Küsimuse meedia',
		questionMediaHelp: 'Lisa pilt, heliklipp või video, mis toetab põhiekraani küsimust.',
		mediaTypeImageHelp: 'Näita põhiekraanil staatilist pilti.',
		mediaTypeAudioHelp: 'Mängi helivihjet või heliefekti.',
		mediaTypeVideoHelp: 'Näita küsimuse ajal videoklippi.',
		removeMedia: 'Eemalda meedia',
		addMedia: 'Lisa meedia',
		loopMedia: 'Korda meediat',
		loopMediaHelp: 'Kasulik lühikeste taustaklippide ja korduva heli jaoks.',
		autoplayVideo: 'Käivita video automaatselt',
		autoplayVideoHelp: 'Alusta videot automaatselt, kui küsimus avaneb.',
		hideYouTubeTitle: 'Peida YouTube pealkiri',
		hideYouTubeTitleHelp: 'Kata põhiekraanil manustatud YouTube video ülemine serv.',
		sourceUrl: 'Allika URL',
		sourceUrlPlaceholder: '/api/v1/media/...',
		videoSourceUrlPlaceholder: '/api/v1/media/... või https://youtu.be/...',
		videoSourceHelp: 'Kasuta otsest videolinki, üles laaditud faili või YouTube linki.',
		uploadFile: 'Laadi fail üles',
		uploadingMedia: 'Meediat laaditakse üles...',
		previewHelp: 'Lisa meedia URL või laadi fail üles, et näha siin eelvaadet.',
		zoomStart: 'Algsuum',
		zoomStartHelp: 'Valikuline suumitase, millest pilt enne eemaldumist algab.',
		zoomOriginX: 'Suumi fookus X',
		zoomOriginXHelp: 'Valikuline horisontaalne fookuspunkt protsendina vasakust servast.',
		zoomOriginY: 'Suumi fookus Y',
		zoomOriginYHelp: 'Valikuline vertikaalne fookuspunkt protsendina ülemisest servast.',
		zoomFocusPreviewHelp: 'Klõpsa eelvaatel, et määrata suumi fookuspunkt.',
		blurCircleBackground: 'Ringi paljastuse taust',
		blurCircleBackgroundBlur: 'Udune pilt',
		blurCircleBackgroundSolid: 'Ühtlane värv',
		blurCircleBackgroundColor: 'Taustavärv',
		blurRevealCurve: 'Udu eemaldamise kiiruse kõver',
		blurRevealCurveHelp: 'Teisendab taimeri lineaarse edenemise udu eemaldamise kiiruseks.',
		blurCircleRevealCurve: 'Ringi kasvu kõver',
		blurCircleRevealCurveHelp: 'Teisendab taimeri lineaarse edenemise ringi raadiuse kasvuks.',
		zoomRevealCurve: 'Suumi kiiruse kõver',
		zoomRevealCurveHelp: 'Teisendab taimeri lineaarse edenemise väljasuumimise kiiruseks.',
		resetRevealCurve: 'Lähtesta kõver',
		resetZoomDefaults: 'Kasuta vaikimisi suumi',
		zoomFocusPreviewCaption:
			'Marker näitab suumi fookuspunkti, mida kasutatakse paljastuse alguses.',
		blurAmount: 'Udu tugevus',
		blurAmountHelp:
			'Skaleerub kuvatava pildi suurusega, et väike eelvaade ja suur ekraan mõjuksid sarnaselt.',
		blurCircleStartSize: 'Ringi algsuurus',
		blurCircleStartSizeHelp: 'Kuvatava pildi suhtes; ring kasvab lõpuks suurema osa pildi peale.',
		howPlayersAnswer: 'Kuidas mängijad vastavad',
		howPlayersAnswerHelp:
			'Vali esmalt suhtlusviis ja seejärel seadista küsimus ning võimalikud valikud.',
		recommendedScoring: 'Soovitatud hindamine',
		inputPrompt: 'Sisendi juhis',
		inputPromptPlaceholder: 'Mida mängijad tegema peaksid?',
		placeholder: 'Kohthoidja',
		placeholderHelp: 'Valikuline abitekst sisendvälja sees',
		minValue: 'Min väärtus',
		maxValue: 'Maks väärtus',
		sliderStep: 'Liuguri samm',
		mapLockedArea: 'Lukustatud kaardiala',
		mapLockedAreaHelp: 'Liiguta ja suumi kaarti, et määrata ala, mida mängijad kasutada saavad.',
		mapCombinedEditorHelp:
			'Seadista lukustatud ala, õige punkt ja punktiraadiused koos punktiarvestuse jaotises.',
		mapPlayerBaseLayer: 'Mängija kaardistiil',
		mapPlayerBaseLayerHelp:
			'Seda stiili kasutatakse mängijate vastamise ajal. Paljastus kasutab endiselt OSM-i.',
		mapBaseLayerOsm: 'OSM siltidega',
		mapBaseLayerLightNoLabels: 'Lihtsustatud ilma siltideta',
		mapPreviewPlayerBaseLayer: 'Hoia all, et näha mängija kaarti',
		mapApplyCurrentView: 'Kasuta praegust vaadet lukustatud alana',
		mapCurrentViewUnsaved: 'Praegune kaardivaade pole veel mängija alana salvestatud.',
		mapCurrentViewSaved: 'Katkendlik ristkülik näitab salvestatud mängija ala.',
		mapCorrectPoint: 'Õige asukoht',
		mapCorrectPointHelp: 'Klõpsa kaardil, et asetada õige punkt.',
		mapScoringMode: 'Kaardi punktirežiim',
		mapScoringBands: 'Raadiuse astmed',
		mapScoringLinear: 'Sujuv vähenemine',
		mapMaxPoints: 'Maksimum punktid',
		mapFullCreditDistance: 'Täispunktide kaugus (m)',
		mapZeroDistance: 'Nullpunktide kaugus (m)',
		mapBands: 'Punktiastmed',
		addMapBand: 'Lisa aste',
		removeMapBand: 'Eemalda aste',
		mapBandDistance: 'Kaugus (m)',
		mapBandLabel: 'Silt',
		mapStreetPreset: 'Tänava mõõtkava',
		mapCityPreset: 'Linna mõõtkava',
		mapCountryPreset: 'Riigi mõõtkava',
		itemsToOrder: 'Järjestatavad elemendid',
		answerChoices: 'Vastusvariandid',
		selectableAnswers: 'Valitavad vastused',
		itemsToOrderHelp: 'Need on elemendid, mida mängijad järjestavad.',
		selectableAnswersHelp: 'Need on valikud, mille seast mängijad saavad valida.',
		addOption: 'Lisa valik',
		correct: 'Õige',
		removeOption: 'Eemalda',
		points: 'Punktid',
		scoringAndCorrectAnswer: 'Punktid ja õige vastus',
		scoringHelp: 'Vali, kuidas see küsimus punkte annab ja mis loetakse õigeks.',
		correctOrderHelp: 'Lohista vastusevariandid õigesse järjekorda.',
		dragOrderItem: 'Lohista elementi',
		moveOrderItemUp: 'Liiguta üles',
		moveOrderItemDown: 'Liiguta alla',
		correctNumber: 'Õige number',
		correctAnswerRubric: 'Õige vastus / hindamisreegel',
		configurePointsAboveHelp:
			'Iga märgitud valik annab oma punktid. Negatiivsed väärtused lahutavad punkte.',
		hostReviewedHelp:
			'Mängujuht vaatab vastused mängu ajal üle. Soovi korral lisa õige vastus või hindamisreegel, mida mängujuhile näidata.',
		displayOnlyHelp:
			'See slaid on ainult näitamiseks või vaadatakse üle väljaspool automaatset hindamist.',
		scoringSummary: 'Punktide kokkuvõte',
		exactNumberSummary: 'Punkte annab ainult täpne number.',
		closestNumberSummary:
			'Lähim arvuline vastus saab põhipunktid. Vahemikud võivad anda osalisi punkte.',
		numberBands: 'Vahemikud',
		numberBandsHelp:
			'Vahemikku jäävad mängijad saavad selle punktid, kui nad ei ole lähima vastuse võitjad.',
		addNumberBand: 'Lisa vahemik',
		removeNumberBand: 'Eemalda vahemik',
		numberBandDistance: '+/- kaugus',
		numberBandLabel: 'Silt',
		configureScoresAbove: 'Seadista punktid ülal olevas valikute loendis',
		markCorrectOption: 'Märgi vastuseloendis õige valik',
		markCorrectOptionHelp: 'Kasuta õige vastuse kõrval olevat raadionuppu „Õige”.',
		hostDecidesCorrectness: 'Mängujuht otsustab õigsuse jooksvalt',
		expectedAnswerPlaceholder: 'Sisesta oodatud vastus',
		acceptedAnswers: 'Lubatud vastused',
		addAcceptedAnswer: 'Lisa vastus',
		removeAcceptedAnswer: 'Eemalda',
		typoTolerance: 'Trükivea taluvus',
		typoToleranceHelp: 'Suurim lubatud Levenshteini kaugus sisestatud vastuste jaoks.',
		noAnswerRequired: 'Vastust pole vaja',
		timer: 'Taimer',
		timerHelp: 'Määra küsimuse tempo ja otsusta, kas see peaks automaatselt sulguma.',
		timerEnabled: 'Luba taimer',
		timerEnabledHelp: 'Näita selle küsimuse jaoks loendurit.',
		timerSeconds: 'Taimeri sekundid',
		resetPreviewTimer: 'Lähtesta taimer',
		enforcedTimer: 'Sunnitud taimer',
		enforcedTimerHelp: 'Sulge küsimus automaatselt, kui loendus jõuab nulli.',
		hostControls: 'Mängujuhi kontrollid',
		hostControlsHelp:
			'Otsusta, mida mängujuht saab näidata ja kui palju käsitsi juhtimist talle jääb.',
		revealAnswers: 'Näita vastuseid',
		revealAnswersHelp: 'Luba mängujuhil ekraanil õige vastus välja tuua.',
		showSubmissions: 'Näita vastuseid',
		showSubmissionsHelp: 'Luba mängujuhil mängijate vastuseid mängu ajal vaadata.',
		customPoints: 'Kohandatud punktid',
		customPointsHelp: 'Luba mängujuhil ülevaatuse ajal käsitsi punktisummat muuta.',
		sectionNavigation: [
			{ id: 'main-screen', label: 'Põhiekraan', icon: 'fluent:desktop-16-filled' },
			{
				id: 'player-answer',
				label: 'Kuidas mängijad vastavad',
				icon: 'fluent:people-community-16-filled'
			},
			{ id: 'scoring', label: 'Punktiarvestus', icon: 'fluent:checkmark-circle-16-filled' },
			{ id: 'timer', label: 'Taimer', icon: 'fluent:timer-16-filled' },
			{
				id: 'host-controls',
				label: 'Mängujuhi nupud',
				icon: 'fluent:person-settings-16-filled'
			}
		],
		shortcutGroups: [
			{
				title: 'Liikumine',
				items: [
					{ keys: 'Alt + ArrowUp', label: 'Eelmine küsimus' },
					{ keys: 'Alt + ArrowDown', label: 'Järgmine küsimus' }
				]
			},
			{
				title: 'Muutmine',
				items: [
					{ keys: 'Cmd/Ctrl + S', label: 'Salvesta mäng' },
					{ keys: 'Cmd/Ctrl + Z', label: 'Võta tagasi' },
					{ keys: 'Cmd/Ctrl + Y', label: 'Tee uuesti' },
					{ keys: 'Cmd/Ctrl + Shift + A', label: 'Lisa küsimus järele' },
					{ keys: 'Cmd/Ctrl + ,', label: 'Lülita täpsemad väljad' },
					{ keys: 'Cmd/Ctrl + Backspace/Delete', label: 'Kustuta küsimus' }
				]
			},
			{
				title: 'Vaade',
				items: [
					{ keys: 'Cmd/Ctrl + Shift + P', label: 'Eelvaade' },
					{ keys: '?', label: 'Ava otseteede abi' }
				]
			}
		],
		headerActionLabels: {
			previousStep: 'Eelmine küsimus',
			nextStep: 'Järgmine küsimus',
			deleteStep: 'Kustuta küsimus',
			shortcuts: 'Otseteed',
			addStepAfter: 'Lisa küsimus järele'
		},
		templateMeta: {
			trivia: {
				label: 'Trivia',
				description: 'Klassikaline ühe õige vastusega valikvastuse küsimus.',
				prompt: 'Vali õige vastus',
				options: ['Valik 1', 'Valik 2', 'Valik 3', 'Valik 4']
			},
			multiple_choice: {
				label: 'Mitmikvalik',
				description: 'Vali üks või mitu vastust koos punktidega valiku kaupa.',
				prompt: 'Vali kõik sobivad',
				options: ['Valik 1', 'Valik 2', 'Valik 3', 'Valik 4']
			},
			closest_guess: {
				label: 'Lähim pakkumine',
				description: 'Mängijad hindavad arvu ja lähim vastus võidab.',
				prompt: 'Sisesta oma parim pakkumine',
				placeholder: '0'
			},
			exact_number: {
				label: 'Täpne number',
				description: 'Punkte annab ainult täpne arvuline vastus.',
				prompt: 'Sisesta täpne number',
				placeholder: '0'
			},
			ordering: {
				label: 'Järjestamine',
				description: 'Mängijad peavad elemendid õigesse järjekorda seadma.',
				prompt: 'Sea need õigesse järjekorda',
				options: ['Element 1', 'Element 2', 'Element 3']
			},
			map_point: {
				label: 'Kaardipunkt',
				description: 'Mängijad asetavad ühe pakkumise lukustatud kaardile.',
				prompt: 'Aseta oma pakkumine kaardile'
			},
			open_answer: {
				label: 'Avatud vastus',
				description: 'Mängijad kirjutavad lühivastuse, mida kontrollitakse täpselt.',
				prompt: 'Kirjuta oma vastus',
				placeholder: 'Sisesta vastus'
			},
			host_judged: {
				label: 'Mängujuht hindab',
				description: 'Kogu vastused ja lase mängujuhil need mängu ajal üle vaadata.',
				prompt: 'Kirjuta oma vastus',
				placeholder: 'Sisesta vastus'
			},
			buzzer: {
				label: 'Summer',
				description: 'Kiireim mängija vajutab ja vastab suuliselt.',
				prompt: 'Vajuta, kui oled valmis'
			},
			blank: {
				label: 'Tühi',
				description: 'Alusta turvalise vaikeseadega ja kohanda kõike ise.',
				prompt: '',
				placeholder: ''
			}
		},
		inputKinds: {
			text: {
				label: 'Vabatekst',
				description: 'Mängijad kirjutavad vastuse oma sõnadega.'
			},
			number: {
				label: 'Arvupakkumine',
				description: 'Mängijad saadavad numbri; võidab täpne või lähim.'
			},
			ordering: {
				label: 'Järjesta elemendid',
				description: 'Mängijad panevad elemendid õigesse järjestusse.'
			},
			radio: {
				label: 'Üks valik',
				description: 'Mängijad valivad loendist ühe vastuse.'
			},
			checkbox: {
				label: 'Mitmikvalik',
				description: 'Mängijad saavad valida mitu vastust, koos punktikaaludega.'
			},
			map: {
				label: 'Kaardipunkt',
				description: 'Mängijad valivad ühe asukoha lukustatud kaardialal.'
			},
			drawing: {
				label: 'Joonistus',
				description: 'Mängijad joonistavad telefonis kiire kritselduse.'
			},
			buzzer: {
				label: 'Summer',
				description: 'Mängijad võistlevad, et esimesena vajutada ja vastata.'
			},
			none: {
				label: 'Mängija sisend puudub',
				description: 'Kasuta slaidi ainult paljastuseks või mängujuhi juhitud hetkeks.'
			}
		},
		evaluations: {
			none: {
				label: 'Punkte ei jagata',
				description: 'Näita küsimust ilma mängijate vastuseid kogumata või hindamata.'
			},
			host_judged: {
				label: 'Mängujuht hindab',
				description: 'Mängujuht otsustab mängu ajal, kas vastused on õiged.'
			},
			exact_text: {
				label: 'Täielik vaste',
				description:
					'Mängijad võivad sobida lubatud vastustega koos valikulise trükivea taluvusega.'
			},
			exact_number: {
				label: 'Täpne number',
				description: 'Punkte annab ainult täpne arvuline vastus.'
			},
			closest_number: {
				label: 'Lähim võidab',
				description: 'Punktid saab lähim arv.'
			},
			ordering_match: {
				label: 'Õige järjekord',
				description: 'Mängijad teenivad punkte, kui tabavad õige järjestuse.'
			},
			multi_select_weighted: {
				label: 'Kaalutud valikud',
				description: 'Iga valitud vastus lisab või lahutab punkte.'
			},
			map_distance: {
				label: 'Kaardi kaugus',
				description: 'Lähemad kaardipakkumised teenivad rohkem punkte.'
			},
			favorite_vote: {
				label: 'Lemmiku hääletus',
				description: 'Mängijad hääletavad ühe anonüümse joonistuse poolt; iga hääl annab punkte.'
			}
		},
		health: {
			missingTitle: 'Pealkiri puudub',
			missingOptions: 'Vähemalt 2 valikut on vaja',
			missingAnswer: 'Õige vastus puudub',
			hostlessSkipped: 'Mängujuhita mäng jätab selle küsimuse vahele',
			hostlessMissingAnswer:
				'Mängujuhita mäng jätab selle küsimuse vahele, sest seda ei saa vastuse põhjal automaatselt hinnata',
			hostlessCheckboxReview:
				'Mängujuhita mäng jätab summerivabad märkeruuduküsimused vahele, kui need vajavad endiselt käsitsi ülevaatust',
			missingMedia: 'Meedia allikas puudub',
			missingTimer: 'Taimer pole määratud'
		},
		imageReveal: {
			none: { label: 'puudub', description: 'Näita pilti muutmata kujul.' },
			blur_to_clear: {
				label: 'hägusast selgeks',
				description: 'Alusta häguselt ja tee pilt aja jooksul selgemaks.'
			},
			blur_circle: {
				label: 'hägus ring',
				description: 'Paljasta pilt liikuva valguslaigu kaudu.'
			},
			zoom_out: { label: 'välja suumimine', description: 'Alusta lähedalt ja tõmba tagasi.' }
		},
		slide: 'Slaid',
		untitledStep: 'Pealkirjata küsimus',
		moveRoundUp: (round) => `Liiguta ${round} üles`,
		moveRoundDown: (round) => `Liiguta ${round} alla`,
		editRound: (round) => `Muuda: ${round}`,
		deleteRound: (round) => `Kustuta ${round}`,
		history: {
			confirmUndoTitle: 'Kinnita tagasivõtmine',
			confirmUndoLabel: 'Võta tagasi',
			confirmUndoMessage: (description) =>
				`Viimane muudatus tehti üle minuti tagasi. Muudatus: ${description}. Kas võtad selle tagasi?`,
			fallbackRoundLabel: (index) => `Voor ${index}`,
			fallbackStepLabel: (index) => `Slaid ${index}`,
			editedDefinitionTitle: (before, after) =>
				`Mängu pealkiri muudeti väärtuselt "${before}" väärtusele "${after}"`,
			editedDefinitionDescription: 'Mängu kirjeldust muudeti',
			changedDefinitionVisibility: (visibility) => `Mängu nähtavuseks määrati ${visibility}`,
			addedRound: 'Lisati voor',
			removedRound: 'Eemaldati voor',
			editedRoundTitle: (before, after) =>
				`Vooru pealkiri muudeti väärtuselt "${before}" väärtusele "${after}"`,
			editedRoundId: (before, after) =>
				`Vooru id muudeti väärtuselt "${before}" väärtusele "${after}"`,
			addedStep: (roundLabel) => `Vooru ${roundLabel} lisati küsimus`,
			removedStep: (roundLabel) => `Voorust ${roundLabel} eemaldati küsimus`,
			editedStepId: (stepLabel) => `Küsimuse "${stepLabel}" id-d muudeti`,
			editedStepTitle: (before, after) =>
				`Küsimuse pealkiri muudeti väärtuselt "${before}" väärtusele "${after}"`,
			editedStepBody: (stepLabel) => `Küsimuse "${stepLabel}" sisu muudeti`,
			editedStepMedia: (stepLabel) => `Küsimuse "${stepLabel}" meediat muudeti`,
			editedStepPlayerInput: (stepLabel) => `Küsimuse "${stepLabel}" mängija sisendit muudeti`,
			editedStepScoring: (stepLabel) => `Küsimuse "${stepLabel}" punktiarvestust muudeti`,
			editedStepTimer: (stepLabel) => `Küsimuse "${stepLabel}" taimerit muudeti`,
			editedStepHostBehavior: (stepLabel) => `Küsimuse "${stepLabel}" mängujuhi seadeid muudeti`,
			editedDefinition: 'Mängu muudeti'
		},
		deleteRoundTitle: (label) => `Kustuta ${label}?`,
		deleteRoundMessage: 'See voor ja kõik selle küsimused eemaldatakse mängust.',
		deleteRoundConfirm: 'Kustuta voor',
		deleteStepTitle: (label) => `Kustuta ${label}?`,
		deleteStepMessage: 'See küsimus eemaldatakse mängust ja seda ei saa redaktoris taastada.',
		deleteStepConfirm: 'Kustuta küsimus'
	},
	error: {
		pageTitle: 'Viga',
		notFound: 'Sellist lehte pole',
		other: 'Midagi läks valesti',
		home: 'Avalehele'
	}
};

const translations = {
	en,
	et
} satisfies Record<Locale, Messages>;

function getDefaultLocale(): Locale {
	if (typeof navigator === 'undefined') {
		return fallbackLocale;
	}

	const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
	return languages.some((language) => language.toLowerCase().startsWith('et'))
		? 'et'
		: fallbackLocale;
}

export const locale = createLocalStorageStore<Locale>('partygame-locale', getDefaultLocale());

export const messages = derived(
	locale,
	($locale) => translations[$locale] ?? translations[fallbackLocale]
);

export function getMessages(localeCode?: Locale): Messages {
	return localeCode ? (translations[localeCode] ?? translations[fallbackLocale]) : get(messages);
}

export function pageTitle(title?: string): string {
	const appName = getMessages().common.appName;
	return title ? `${title} | ${appName}` : appName;
}

export function connectionLabel(connected: boolean): string {
	const common = getMessages().common;
	return connected ? common.live : common.disconnected;
}
