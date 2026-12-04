// Preview-mode film list, used only when no TMDB key is set.
// [title, year, runtime, genres, synopsis]
const RAW = [
  ["Elf", 2003, 97, "Comedy, Family", "Raised by elves at the North Pole, a very tall human heads to New York to find his real dad."],
  ["Home Alone", 1990, 103, "Comedy, Family", "Left behind at Christmas, an eight-year-old defends the family house from two bumbling burglars."],
  ["The Muppet Christmas Carol", 1992, 85, "Family, Musical", "Scrooge gets three ghostly visits, with Kermit, Miss Piggy and a lot of songs."],
  ["Love Actually", 2003, 135, "Romance, Comedy", "Eight loosely linked love stories play out in London in the weeks before Christmas."],
  ["The Holiday", 2006, 136, "Romance, Comedy", "Two heartbroken women swap homes across the Atlantic for the festive break."],
  ["It's a Wonderful Life", 1946, 130, "Drama, Fantasy", "An angel shows a despairing man what his town would look like if he had never been born."],
  ["The Polar Express", 2004, 100, "Animation, Family", "A doubting boy boards a magical train bound for the North Pole on Christmas Eve."],
  ["Klaus", 2019, 96, "Animation, Comedy", "A selfish postman and a reclusive toymaker accidentally start a very famous tradition."],
  ["Arthur Christmas", 2011, 97, "Animation, Comedy", "Santa's clumsy younger son races to deliver one forgotten present before dawn."],
  ["Die Hard", 1988, 132, "Action, Thriller", "A New York cop takes on armed robbers at an office Christmas party. Yes, it counts."],
  ["The Grinch", 2018, 86, "Animation, Family", "A grumpy green loner plans to steal Christmas from the cheerful town below."],
  ["How the Grinch Stole Christmas", 2000, 104, "Comedy, Family", "Whoville's most famous grump schemes to ruin everyone's Christmas."],
  ["Nativity!", 2009, 105, "Comedy, Family", "A primary school teacher fibs that Hollywood is coming to see his class nativity."],
  ["Miracle on 34th Street", 1994, 114, "Family, Drama", "A department store Santa claims to be the real thing, and ends up in court proving it."],
  ["The Santa Clause", 1994, 97, "Comedy, Family", "After an accident on the roof, a divorced dad finds himself becoming Santa."],
  ["Jingle All the Way", 1996, 89, "Comedy, Family", "A dad battles the whole city to buy this year's must-have toy on Christmas Eve."],
  ["Scrooged", 1988, 101, "Comedy, Fantasy", "A cynical TV boss gets the Christmas Carol treatment on live television."],
  ["The Nightmare Before Christmas", 1993, 76, "Animation, Musical", "The Pumpkin King of Halloween Town discovers Christmas and tries to run it himself."],
  ["Gremlins", 1984, 106, "Comedy, Horror", "A cute Christmas present comes with three rules. Somebody breaks all of them."],
  ["Last Christmas", 2019, 103, "Romance, Comedy", "A Christmas shop elf with a messy life meets someone who changes her outlook."],
  ["The Snowman", 1982, 26, "Animation, Family", "A boy's snowman comes to life and takes him flying through the winter night."],
  ["Frozen", 2013, 102, "Animation, Musical", "A fearless princess sets off to find her sister, whose icy powers have trapped the kingdom."],
  ["Klaus Returns", 2025, 92, "Animation, Family", "A made-up sequel, here so the preview list has plenty to search."],
  ["Noelle", 2019, 100, "Comedy, Family", "Santa's daughter steps up when her brother gets cold feet about the family job."],
  ["A Christmas Story", 1983, 94, "Comedy, Family", "All Ralphie wants for Christmas is an air rifle, and everyone says no."],
  ["Get Santa", 2014, 102, "Comedy, Family", "A boy and his just-out-of-prison dad try to break Santa out of a London jail."],
  ["The Christmas Chronicles", 2018, 104, "Comedy, Adventure", "Two siblings try to catch Santa on camera and end up helping save Christmas."],
  ["White Christmas", 1954, 120, "Musical, Romance", "Two song-and-dance men team up with a sister act to save a struggling Vermont inn."],
  ["Bad Santa", 2003, 92, "Comedy, Crime", "A con man works as a mall Santa every year to rob the store. Not one for the kids."],
  ["Anna and the Apocalypse", 2017, 93, "Horror, Musical", "A Scottish Christmas musical, except with a zombie outbreak."],
];

const HUES = [205, 222, 250, 265, 190, 280, 235];

export const MOCK_FILMS = RAW.map(([title, year, runtime, genres, overview], i) => ({
  tmdbId: 900001 + i,
  title,
  year: String(year),
  runtime,
  overview,
  tagline: "",
  poster: null,
  backdrop: null,
  genres: genres.split(", "),
  rating: Math.round((6 + ((i * 37) % 30) / 10) * 10) / 10,
  cert: "",
  director: [],
  cast: [],
  trailer: null,
  providers: null,
  hue: HUES[i % HUES.length],
}));

export const MOCK_SEED = [
  [0, ["Cem"]], [2, ["Nan", "Cem"]], [7, ["Spain crew"]], [1, ["Dad"]],
  [8, ["Mum"]], [5, ["Nan"]], [9, ["Uncle"]], [17, ["Spain crew"]],
];
