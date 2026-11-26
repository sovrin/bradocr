export default defineEventHandler((event) => {
    const filename = getRouterParam(event, 'filename', { decode: true }) ?? '';

    if (!BRAG_FILENAME_REGEX.test(filename)) {
        setResponseStatus(event, 400);
        return { error: 'Invalid brag doc filename' };
    }

    const doc = loadBragByFilename(env.BRAGS_FOLDER, filename);
    if (!doc) {
        setResponseStatus(event, 404);
        return { error: 'Brag doc not found' };
    }
    return doc;
});
