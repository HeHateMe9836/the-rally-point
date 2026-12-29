/* The Rally Point platoon directory.
   Add a platoon by copying the example into this array. That is the only edit.
   A production deploy announces each new platoon in Discord #general.
   Set featured: true on one platoon for Platoon of the Week.
   sponsor is optional. When featured and sponsor is set, the homepage shows
   "presented by [sponsor]". Leave sponsor off when nobody is sponsoring it.
   region: NA, EU, UK, OCE, ASIA, SA, GLOBAL
   platform: PC, Xbox, PlayStation, Crossplay
   playstyles: Competitive, Casual, Milsim, Training/New Player Friendly
   discord: a discord.gg or discord.com/invite link. The directory uses it
   for the Join button and, when the invite is still live, member and online counts.
   logo: optional https image, or a root-relative path like /assets/platoons/name.png.
   slug is optional. When set, the public page is /platoons/<slug>.
   When omitted, the slug comes from the platoon name.

   Optional Platoon HQ fields. Omit a field, or use an empty array, and that
   section stays off the page. Do not invent members, announcements, or clips.
   roster: [{ gamerTag, role }] — member roster with gamer tags.
   announcements: [{ date, title, body }] — notes from the platoon.
   featuredVideos: [{ youtubeId, title, creator }] — clips tagged with a member
   gamer tag. youtubeId is the 11-character YouTube id. creator is that gamer tag.
   Clips in js/clips.js with a matching platoonSlug are merged into this section.
*/
window.RALLY_PLATOONS = [
  {
    name: "2nd Ranger Battalion",
    discord: "https://discord.gg/Hm5gUzfQ3",
    logo: "/assets/platoons/2nd-ranger-battalion.png",
    region: "NA",
    platform: "Crossplay",
    playstyles: ["Casual"],
    members: 250,
    pitch: "Life comes first, free speech protected, casual team that plays together to win!",
    featured: true
  },
  {
    name: "Marine Combat Reconnaissance",
    discord: "https://discord.gg/eZPK6kQpy",
    logo: "/assets/platoons/marine-combat-reconnaissance.png",
    region: "NA",
    platform: "Crossplay",
    playstyles: ["Competitive", "Milsim", "Training/New Player Friendly"],
    members: 45,
    pitch: "Frequent Operations"
  },
  {
    name: "Hellbound Battalion",
    discord: "https://discord.gg/EQ3Xz94gN",
    logo: "/assets/platoons/hellbound-battalion.png",
    region: "NA",
    platform: "Crossplay",
    playstyles: ["Casual", "Milsim", "Training/New Player Friendly"],
    members: 20,
    pitch: "Life and family always come first. Real life comes before the game. But when we hit the battlefield, we stand together as brothers. Hellbound Battalion is built on teamwork, loyalty, leadership, and respect. One Battalion. One Brotherhood. Into Hell We March."
  },
  {
    name: "6th Armoured Division",
    discord: "https://discord.gg/6ad",
    logo: "/assets/platoons/6th-armoured-division.png",
    region: "NA",
    platform: "Crossplay",
    playstyles: ["Competitive", "Casual", "Milsim", "Training/New Player Friendly"],
    members: 215,
    pitch: "6AD is a combined arms clan with a focus on Armour, and a milsim structure. We cover all levels of gameplay, from casual game nights to comp matches, and are open to new players. Currently participating in Devils Gambit and the upcoming HLL Championship Series. 18+ Mic's required"
  },
  {
    name: "THE 504TH DEVILS",
    discord: "https://discord.gg/the504thdevils",
    logo: "/assets/platoons/the-504th-devils.png",
    region: "NA",
    platform: "Crossplay",
    playstyles: ["Casual"],
    members: 2951,
    pitch: "The 504th Devils are a Hell Let Loose community playing both WW2 and Vietnam. We run our own servers, fill them ourselves, host events and competitive matches, and build our own tools. Built by players, for players. Hop in voice, play a match, and find a squad that shows up."
  },
  {
    name: "Bad Company",
    discord: "https://discord.gg/Badcompanyclan",
    logo: "/assets/platoons/bad-company.png",
    region: "EU",
    platform: "Crossplay",
    playstyles: ["Casual"],
    members: 200,
    pitch: "Provide a fun, welcoming, and inclusive environment for all members. Whether you're new or a veteran, we aim to ensure every member has someone to play with."
  },
  {
    name: "The 437 Husky Squadron",
    discord: "https://discord.com/invite/tGyxPR3JUp",
    logo: "/assets/platoons/the-437-husky-squadron.png",
    region: "NA",
    platform: "Crossplay",
    playstyles: ["Competitive", "Casual", "Milsim", "Training/New Player Friendly"],
    members: 100,
    pitch: "Tight and very welcoming group. Run by OG HLL Vets. Northwest coast based. 420 and alcohol friendly. Comp experienced. Leagues; ICL, VCL currently 3rd place. Not strict, no ranks imposed on gamertag. No training demanded. Free speech protected, life comes first. 21+ Mature Group"
  }
  // {
  //   name: "Example Rifles",
  //   discord: "https://discord.gg/example",
  //   logo: "",
  //   region: "NA",
  //   platform: "PC",
  //   playstyles: ["Casual", "Training/New Player Friendly"],
  //   members: 24,
  //   pitch: "Evening ops on NA servers. New riflemen welcome.",
  //   featured: true,
  //   sponsor: "Example Outfitters",
  //   roster: [
  //     { gamerTag: "Rifleman#0001", role: "Squad lead" }
  //   ],
  //   announcements: [
  //     { date: "2026-12-17", title: "Op night", body: "Server and time go here." }
  //   ],
  //   featuredVideos: [
  //     { youtubeId: "xxxxxxxxxxx", title: "Clip title", creator: "Rifleman#0001" }
  //   ]
  // }
];
