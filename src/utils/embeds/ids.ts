// Button and menu custom IDs for Discord interactions
export const PULL_BUTTON_PREFIX = 'gacha:pull:';
export const COLLECTION_MENU_ID = 'gacha:collection:page';
export const COLLECTION_ID_PREFIX = 'gacha:collection:';
export const COLLECTION_RELIC_MENU_ID = 'gacha:collection:relic';
export const COLLECTION_BACK_ID = 'gacha:collection:back';
export const COLLECTION_CONSECRATE_ID = 'gacha:collection:consecrate';
export const SHOP_ID_PREFIX = 'gacha:shop:';
export const SHOP_RARITY_ID = 'gacha:shop:rarity';
export const SHOP_LIST_ID = 'gacha:shop:list';
export const SHOP_CONFIRM_ID = 'gacha:shop:confirm';
export const SHOP_BACK_ID = 'gacha:shop:back';

// Trade components are persistent (routed by interactionCreate, not by a collector):
// the ids carry the data they need, e.g. 'trade:accept:42'.
export const TRADE_ID_PREFIX = 'trade:';
export const TRADE_WANTED_PREFIX = 'trade:wanted:';
export const TRADE_ACCEPT_PREFIX = 'trade:accept:';
export const TRADE_CANCEL_PREFIX = 'trade:cancel:';
export const TRADE_GIVE_PREFIX = 'trade:give:';

// Special values
export const COLLECTION_OVERVIEW = 'overview';
