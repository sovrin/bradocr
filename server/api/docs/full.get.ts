export default defineEventHandler(() =>
    loadAllBrags(env.BRAGS_FOLDER)
        .map((doc) => loadBragByFilename(env.BRAGS_FOLDER, doc.filename))
        .filter(Boolean),
);
