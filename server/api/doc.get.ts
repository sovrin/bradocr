export default defineEventHandler((event) => {
    const docs = loadAllBrags(env.BRAGS_FOLDER);
    if (docs.length === 0) {
        setResponseStatus(event, 404);
        return { error: 'No brag docs found' };
    }
    return loadBragByFilename(env.BRAGS_FOLDER, docs[0].filename);
});
