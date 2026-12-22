import type { Sport } from "@/lib/demo/types";

/**
 * One entry per sport: the home page's sport cards, the small pictures in event lists, the event
 * page header and the photo credit in the footer all read from here. To change a photo, drop a new
 * file into public/img/sports/ and edit its entry; CSS turns a colour photo black and white.
 *
 * The photos show real people. They stand for the sport only: never use them on a fighter's
 * profile, a bout page or next to a fighter's name.
 */
export type SportStyle = {
  key: Sport;
  name: string;
  /** Text field of the card: a fill class in styles/home.css ("gold", "ink" or "grey"). */
  tone: "gold" | "ink" | "grey";
  photo?: {
    src: string;
    width: number;
    height: number;
    /** object-position from 761 px, and below. Face and glove or foot must stay in frame. */
    pos: string;
    posPhone: string;
    author?: string;
    href?: string;
  };
};

export const PHOTO_LICENSE = {
  name: "CC BY 2.0",
  href: "https://creativecommons.org/licenses/by/2.0/",
};

export const SPORT_STYLE: SportStyle[] = [
  {
    key: "boks",
    name: "Bokss",
    tone: "gold",
    photo: {
      src: "/img/sports/boks.jpg",
      width: 1024,
      height: 681,
      pos: "88% 30%",
      posPhone: "62% 50%",
      author: "U.S. Army",
      href: "https://www.flickr.com/photos/familymwr/6802876519",
    },
  },
  {
    key: "mma",
    name: "MMA",
    tone: "ink",
    photo: {
      src: "/img/sports/mma.jpg",
      width: 1024,
      height: 685,
      pos: "12% 30%",
      posPhone: "17% 50%",
      author: "Poi Beltran",
      href: "https://www.flickr.com/photos/poibeltran/5862067853",
    },
  },
  {
    key: "kik",
    name: "Kikbokss",
    tone: "grey",
    photo: {
      src: "/img/sports/kikbokss.jpg",
      width: 1024,
      height: 680,
      pos: "62% 30%",
      posPhone: "72% 50%",
      author: "MartialArtsNomad.com",
      href: "https://www.flickr.com/photos/superwebdeveloper/5871115319",
    },
  },
];

export const sportStyle = (k: Sport): SportStyle | undefined =>
  SPORT_STYLE.find((s) => s.key === k);

/** Photos that carry a credit, in card order. */
export const photoCredits = () =>
  SPORT_STYLE.flatMap((s) =>
    s.photo?.author && s.photo.href ? [{ author: s.photo.author, href: s.photo.href }] : [],
  );
