import { words } from "./names";
// Each subject family has its own grammatical frames and imagery.
export const themes = [
  [
    "思念",
    "Your Voice|A Letter|Our Shadow|The Photograph|One Last Kiss|Your Name|The Last Train|Your Laughter|A Promise|The Long Way Home|Our Song|The Truth|Your Smile|A Memory|Our First Summer|Your Hand|The First Snow|Your Jacket|An Empty Chair|A Red Umbrella|A Farewell|Your Footsteps|The Last Bus|Our Secret|The Moon",
    "I Still Remember|Do You Remember|I Keep Looking for|I Almost Forgot|Waiting for|The Story of|Dreaming of|I Miss|A Song for|You Left Me with|I Wrote About|One Night Without|I Still Dream of|Holding On to|Nothing Left but|The Echo of|Everything but|All I Need Is|What Became of|All I Have Is",
  ],
  [
    "自由",
    "the Border|the Rooftops|the Open Road|the Hills|the Last Station|the City Limits|the River|the Highway|the Lighthouse|the Airport|the Harbor|the Coast|the Skyline|the Horizon|the West Side|the Moon|the Ocean|the North Star|the Sea|the Valley|the Forest|the Mountains|the Bridge|the Water|the Edge",
    "Take Me to|Meet Me at|Run to|Somewhere Beyond|A Map to|A Ticket to|Back to|A Long Way from|Race You to|From Here to|Letters from|We Belong Beyond|No Sleep Until|New Life Beyond|Last Stop Before|Dreams Beyond|Footprints Near|Home Is Beyond|Memories of|The Road to",
  ],
  [
    "自我",
    "the Silence|the Storm|the Noise|the Fear|the Rules|the Pressure|the Doubt|the Darkness|the Pain|the Crowd|the Shadows|the Rumors|the Past|the Flames|the Cold|the Tide|the Chaos|the Smoke|the Rain|the Static|the Thunder|the Waves|the Night|the Wind|the Fall",
    "Louder Than|Stronger Than|I Survived|We Rise Above|Dance Through|Stand Against|No More Running from|Through|A Way Out of|The Weight of|Fearless in|I Can Face|Beyond|Hold On Through|Making Peace with|Brave Enough for|Unbroken by|Out of|I Will Remember|Rising Above",
  ],
  [
    "相遇",
    "Midnight|Sunrise|Sunset|Daybreak|Dawn|Last Call|Closing Time|Dusk|Half Past Two|Noon|First Light|Twilight|Showtime|Blue Hour|Break of Day|Three AM|Nightfall|Four AM|Eleven|Quarter Past Nine|Half Past Ten|Two AM|First Light of Day|Five AM|Eight",
    "Kiss Me Before|Save a Dance for|Stay Until|I Called You at|You Found Me at|Meet Me After|Just Before|We Met at|Love After|The Streetlights at|The Train at|A Secret Before|One Song Before|Call Me at|We Danced Until|Still Awake at|Rain Before|Somewhere After|A Taxi at|Hold Me Until",
  ],
  [
    "成長",
    "the Summer|the Morning|December|Sunday|the Weekend|the Spring|the Winter|the Autumn|July|September|the New Year|January|the Night|the Next Chapter|the Last Goodbye|the First Day|the Last Day|the Holidays|Tomorrow|the Rainy Season|the Final Show|the First Show|the New Season|the Next Sunrise|Graduation Day",
    "A Postcard from|Remember|Ready for|A Toast to|A Song for|Waiting for|Counting Down to|Here Comes|Say Hello to|The Color of|The Promise of|Letters to|Before|Dreams of|A Gift for|The Sound of|One Step Closer to|The Taste of|The Shape of|Pictures of",
  ],
  [
    "愛情",
    "Stay|Dance|Let Go|Breathe|Come Home|Begin Again|Run Away|Be Honest|Say Goodbye|Fall in Love|Start Over|Take a Chance|Make It Right|Hold On|Look Back|Trust Again|Believe|Try Again|Tell the Truth|Move On|Dream Again|Smile|Leave|Speak Up|Remember",
    "Promise You Will|Just|Too Late to|Tell Me How to|Show Me How to|I Want to|Do We Have to|Teach Me to|You Can|We Can|If You|We Could|Learning to|All I Want Is to|I Cannot|Let Me|One More Reason to|You Make Me Want to|I Am Ready to|I Will",
  ],
].map(([theme, subjects, frames]) => ({
  theme,
  subjects: subjects.split("|"),
  frames: frames.split("|"),
}));
const moods = words(
  "Amber Azure Velvet Silver Golden Silent Electric Hidden Quiet Neon Soft Crimson Paper Crystal Lunar Violet Pale Midnight Blue Endless Rose Scarlet Indigo Summer Autumn Winter Distant Broken Secret Wild",
);
const images = words(
  "Horizons Letters Skylines Dreams Echoes Mirrors Rooms Tides Shadows Gardens Memories Postcards Roads Seasons Waves Nights Diaries Signals Stories Chapters Windows Promises Portraits Lanterns",
);
export const albumTitles = moods.flatMap((m) => images.map((i) => m + " " + i));
export const genres = words(
  "Pop Hip-hop R&B Electronic Rock Ballad Retro Latin Acoustic Experimental Jazz",
);
export const songTitles = themes.map((t) =>
  t.frames.flatMap((f) => t.subjects.map((s) => f + " " + s)),
);
