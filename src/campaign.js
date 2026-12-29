// run.stage is the global arena number. run.level tracks character XP separately.
export const CHAPTER_SIZE = 10
export const CHAPTERS = 10
export const LAST_LEVEL = CHAPTERS * CHAPTER_SIZE
export const chapterIndex = stage => Math.floor((stage - 1) / CHAPTER_SIZE)
export const isBossLevel = stage => stage > 0 && stage <= LAST_LEVEL && stage % CHAPTER_SIZE === 0
export const isEliteLevel = stage => stage > 0 && stage <= LAST_LEVEL && stage % CHAPTER_SIZE === CHAPTER_SIZE / 2
export const startsChapter = stage => (stage - 1) % CHAPTER_SIZE === 0
export const enemyHealthScale = count => [1,1.7,2.4,3.1][Math.min(4,Math.max(1,Math.trunc(count)||1))-1]
