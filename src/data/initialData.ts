import { PhotoItem, CoupleInfo } from '../types/wedding.ts';

export const LOVE_QUOTES: string[] = [
  '与你同行，不问归期，所往皆是欢喜',
  '浮世三千，吾爱有三：日、月与卿',
  '愿执子之手，与子偕老，此生共白头',
  '春水初生，春林初盛，十里春风不如你',
  '斯人若彩虹，遇上方知有',
  '以爱之名，共度余生，柴米油盐皆成诗',
  '晓看天色暮看云，行也思君，坐也思君',
  '山水一程，三生有幸，遇你便是人间暖',
  '所爱隔山海，山海皆可平，唯爱永不息',
  '一房两人三餐四季，因你而在的每一个黄昏',
  '深情不及久伴，厚爱无需多言',
  '你是我漫长岁月里，最温柔的奇迹',
  '两姓联姻，一堂缔约，良缘永结，匹配同称',
  '眼里有光，心中有你，往后余生满心欢喜',
  '心之所向，步履所往，人间至味是相伴',
];

export const getRandomLoveQuote = (): string => {
  return LOVE_QUOTES[Math.floor(Math.random() * LOVE_QUOTES.length)];
};

export const INITIAL_PHOTOS: PhotoItem[] = [
  {
    id: 'photo-1',
    url: '/assets/images/wedding_ceremony_kiss_1793610176434.jpg',
    quote: '与你同行，不问归期，所往皆是欢喜',
    likes: 128,
  },
  {
    id: 'photo-2',
    url: '/assets/images/wedding_bouquet_portrait_1793610193222.jpg',
    quote: '愿执子之手，与子偕老，此生共白头',
    likes: 96,
  },
  {
    id: 'photo-3',
    url: '/assets/images/wedding_champagne_toast_1793610193307.jpg',
    quote: '春水初生，春林初盛，十里春风不如你',
    likes: 152,
  },
  {
    id: 'photo-4',
    url: '/assets/images/wedding_reception_dance_1793610177843.jpg',
    quote: '斯人若彩虹，遇上方知有',
    likes: 214,
  },
  {
    id: 'photo-5',
    url: '/assets/images/wedding_rings_minimal_1793610178202.jpg',
    quote: '以爱之名，共度余生，柴米油盐皆成诗',
    likes: 177,
  },
];

export const INITIAL_COUPLE: CoupleInfo = {
  partner1: '毛路明',
  partner2: '扶莹莹',
  date: '2026.11.13 农历十月初五',
  venue: '安阳市汤阴县中翊酒店水晶厅',
  quote: '执子之手，与子偕老',
  vowSnippet: '愿以柴米油盐之温情，共度往后每一个日出日落。',
};

export const INITIAL_BLESSINGS = [
  { sender: '伴郎团', text: '祝路明 & 莹莹新婚大吉，永浴爱河！' },
  { sender: '闺蜜小芸', text: '世界上最美的新娘扶莹莹，一定要永远幸福快乐！' },
  { sender: '汤阴亲友', text: '中翊酒店齐贺喜，百年好合，早生贵子！' },
  { sender: '大学同窗', text: '从校服到婚纱，路明要一辈子好好宠莹莹！' },
  { sender: '大姑一家', text: '恭祝路明、莹莹白头偕老，幸福美满！' },
  { sender: '好友李博', text: '郎才女貌，天作之合！敬你们的爱！' },
  { sender: '表妹小涵', text: '愿你们的日子比红枣还甜，比蜜还美！' },
];
