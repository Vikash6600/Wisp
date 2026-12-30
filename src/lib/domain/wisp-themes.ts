export interface WispTheme {
	name: string;
	base: string;
	panel: string;
	tile: string;
	ink: string;
	accent: string;
	landscape?: { sky: string[]; glow: string[]; hills: string[] };
}

export const wispThemes: readonly WispTheme[] = [
	{name: "Twilight",base: "#111d42",panel: "#192956",tile: "#283b70",ink: "#f2f6ff",accent: "#ededff",landscape: {sky: ["#142455","#5267ad","#b596da","#ffae94","#5d6498","#232d58","#10142b"],glow: ["#ffefbb","#ff917b99","#e073b300"],hills: ["#7769a6","#55578f","#424882","#283b70","#192956","#111d42"]}},
	{name: "Aurora",base: "#041c2b",panel: "#092836",tile: "#103951",ink: "#f2f6ff",accent: "#a7ffe2",landscape: {sky: ["#021d30","#086366","#26aa92","#77f3c0","#337298","#0c334a","#041623"],glow: ["#c5ffe4","#46ffd677","#3be2ba00"],hills: ["#318b93","#246077","#174966","#103951","#092836","#041c2b"]}},
	{name: "Ember",base: "#270f20",panel: "#40152a",tile: "#532038",ink: "#f2f6ff",accent: "#ffdbc5",landscape: {sky: ["#351328","#95344b","#f37f55","#ffcb81","#b84846","#552131","#240f1e"],glow: ["#fff4bb","#ff992699","#ff442200"],hills: ["#bd5550","#983849","#70233e","#532038","#40152a","#270f20"]}},
	{name: "Glacier",base: "#0d2139",panel: "#153453",tile: "#264369",ink: "#f2f6ff",accent: "#cef6ff",landscape: {sky: ["#17355c","#498fc2","#a6dcef","#dcfbff","#81bbde","#4873aa","#102644"],glow: ["#ffffff","#c0eeff88","#61bbff00"],hills: ["#6899ba","#4476a3","#325884","#264369","#153453","#0d2139"]}},
	{name: "Orchid",base: "#220f36",panel: "#341451",tile: "#451b68",ink: "#f2f6ff",accent: "#f6dfff",landscape: {sky: ["#301552","#763eae","#cd86f7","#ffabd9","#a665c5","#562474","#230e3c"],glow: ["#ffdbff","#f667de99","#ef21cf00"],hills: ["#994db5","#743592","#592376","#451b68","#341451","#220f36"]}},
	{name: "Graphite",base: "#111218",panel: "#20232a",tile: "#30343e",ink: "#f2f6ff",accent: "#f3f4f8",landscape: {sky: ["#111218","#434954","#898e99","#c5c6cb","#6f7079","#32363d","#111318"],glow: ["#ffffff","#d1d2d555","#aaaaaa00"],hills: ["#797e87","#5b5f69","#404351","#30343e","#20232a","#111218"]}},
	{name: "Jade",base: "#091f1e",panel: "#12342e",tile: "#1c443d",ink: "#f2f6ff",accent: "#dcfacc",landscape: {sky: ["#0b2426","#2c6553","#94b984","#f0df98","#5e8b62","#264e3a","#0d211e"],glow: ["#fffacf","#d0eb8077","#a7db4d00"],hills: ["#62815f","#416f57","#265748","#1c443d","#12342e","#091f1e"]}},
	{name: "Rosewood",base: "#281323",panel: "#391931",tile: "#522440",ink: "#f2f6ff",accent: "#ffdfeb",landscape: {sky: ["#441b37","#9f4363","#f29ca4","#f7cab2","#b46d84","#692a4d","#33172b"],glow: ["#fff6da","#ffaeac99","#fa609900"],hills: ["#b4637e","#954667","#713454","#522440","#391931","#281323"]}},
	{name: "Midnight",base: "#05091c",panel: "#070f2b",tile: "#0a143d",ink: "#f2f6ff",accent: "#ccdeff",landscape: {sky: ["#05071c","#151c54","#2e42ac","#6b8dff","#143690","#121e58","#030820"],glow: ["#b4dfff","#539aff99","#124dff00"],hills: ["#243b8e","#1c2d72","#111f55","#0a143d","#070f2b","#05091c"]}},
	{name: "True Black",base: "#000000",panel: "#080808",tile: "#151515",ink: "#fafafa",accent: "#ffffff"},
	{name: "Dark",base: "#141416",panel: "#1d1d20",tile: "#29292e",ink: "#f6f6f7",accent: "#c4b5fd"},
	{name: "Slate",base: "#101921",panel: "#192631",tile: "#233442",ink: "#eff6ff",accent: "#8dd8ff"},
	{name: "Navy",base: "#090f25",panel: "#101a36",tile: "#1a294b",ink: "#f1f4ff",accent: "#aabaff"},
	{name: "Forest",base: "#081a16",panel: "#102720",tile: "#19362e",ink: "#eefcf5",accent: "#8fe6ba"},
	{name: "Plum",base: "#1e1225",panel: "#2c1c34",tile: "#402c4a",ink: "#fff2ff",accent: "#f1b8f9"},
	{name: "White",base: "#ffffff",panel: "#ffffff",tile: "#f3f4f6",ink: "#17171b",accent: "#22242a"},
	{name: "Ivory",base: "#faf6eb",panel: "#fffdf5",tile: "#f4eddf",ink: "#30281e",accent: "#754327"},
	{name: "Mist",base: "#edf2f8",panel: "#ffffff",tile: "#e6eef7",ink: "#172539",accent: "#284f9c"}
];
export const WISP_THEME_KEY = 'weeklytracker.wispTheme';
