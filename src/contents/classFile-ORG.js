/*********************************************
 * This file contains classes for the frontend contents scripts
 *********************************************/

"use strict";

const prefix = 'ss_elem_';  // Id prefix, that matches the listbox
const additionalParam = 'excludeElements=Producer,Role,Writer,Rating,Director,Image,Guid,UltraBlurColors,Genre,Country,CommonSenseMedia&excludeFields=viewCount,identifier,mediaTagPrefix,librarySectionUUID,grandparentSlug,mediaTagVersion,librarySectionKey,librarySectionTitle,parentRatingKey,grandparentRatingKey,parentGuid,grandparentGuid,grandparentKey,parentKey,titleSort,contentRating,audienceRating,thumb,parentThumb,grandparentArt,lastViewedAt,grandparentTheme,year,duration,originallyAvailableAt,addedAt,updatedAt,audienceRatingImage,hasVoiceActivity,videoProfile,videoFrameRate,container,videoCodec,audioCodec,audioChannels,aspectRatio,height,width,bitrate,id,size,codec,default,bitDepth,chromaLocation,chromaSubsampling,codedHeight,codedWidth,colorPrimaries,colorRange,colorSpace,colorTrc,frameRate,level,profile,refFrames,canNormalizeLoudness,channels,audioChannelLayout,samplingRate,canAutoSync,slug,studio,primaryExtraKey,contentRatingAge,originalTitle&includeExtras=1';
const normalizePath = path => path.replace(/[\\/]+/g, '/'); // Normalize a filename with path
const filePath = file => file.slice(0, file.lastIndexOf('/'));  // Returns a filepath to a file

class fileItem {
    constructor() {
        this.type = null;
        this.title = null;
        this.srvID = null;
        this.key = null;
        this.fileName = null;
        this.displayTitle = null;
        this.id = null;
        this.languageTag = null;
        this.showTitle = null;  // Only set if sub is for an episode
        this.se = null; // SxxEyy and only for an episode
        this.resolution = null; // Only for a video
        this.summary = null;
        this.albumTitle = null;
        this.artist = null;
        this.trackNo = null;
    }

    async add(response, libPath, type, srvAddress, srvID) {    // public function
        switch (type) {
            case 'movie':
                console.log("Ged 1 addItem", await this.#getItems(response, type, libPath, srvAddress, srvID));
                return await this.#addMovie(response, libPath);
            default:
                return [];
        }
    }

//#region internal functions

    async #addMovie(response, libPath) {
        let result = [];
        result.push.apply(result, await this.#addExtraMovie(response, libPath));
        result.push.apply(result, await this.#addMovieItems(response, libPath));
        return result;
    }

    async #addExtraMovie(response, libPath) { // Add extras for a movie
        const result = [];
        for (let idxMetadata = 0; idxMetadata < response['MediaContainer']['Metadata'].length; idxMetadata++) {
            if (response['MediaContainer']['Metadata'][idxMetadata].hasOwnProperty('Extras')) { //We found some extras
                for (let idxExtras = 0; idxExtras < response['MediaContainer']['Metadata'][idxMetadata]['Extras']['Metadata'].length; idxExtras++) {    // Walk the extras and find local candidates
                    const extra = response['MediaContainer']['Metadata'][idxMetadata]['Extras']['Metadata'][idxExtras];
                    if (extra['guid'].startsWith('file://')) {  //Local extra
                        result.push(await this.#addExtraItem(extra, libPath, response['MediaContainer']['Metadata'][idxMetadata]['title']));
                    }
                }
            }
        }
        return result;
    }

    async #addExtraItem(extra, libPath, title) { // Add the extra item
        // ********** TODO Only if extras are present ********
        const item = new fileItem();
        item.title = extra.title;
        item.type = 'extra';
        item.key = extra.Media[0].Part[0].key;
        item.displayTitle = `${title} - ${item.title} (Extra)`;
        item.srvID = await getIDFromURL(document.URL);
        item.resolution = extra.Media[0].videoResolution;
        const arrKey = item.key.split('/');
        item.id = `${prefix}${arrKey[3]}-${arrKey[4]}`;
        //fileName
        item.fileName = this.#getFileName(extra.Media[0].Part[0].file, libPath);
        return item;
    }

    async #addMovieItems(response, libPath) { // Add a movie
        let result = [];
        let images = [];    // tmp store for poster objects
        let imagePath = null;   // Where to put posters
        let imagesDone = null;
        const srvID = getIDFromURL(document.URL);
        for (let idxMetadata = 0; idxMetadata < response.MediaContainer.Metadata.length; idxMetadata++) { // Walk the Metadata
            const item = new fileItem();
            const metadata = response.MediaContainer.Metadata[idxMetadata];
            item.title = metadata.title;
            item.type = metadata.type;
            item.srvID = await getIDFromURL(document.URL);
            item.summary = metadata.summary;
            // Check for images
            if (metadata.hasOwnProperty('Image')) {
                if (!imagesDone) {
                    images = images.concat(metadata.Image);
                }
            }
            for (let idxMedia = 0; idxMedia < metadata.Media.length; idxMedia++) {  // Walk the medias
                const media = metadata.Media[idxMedia];
                item.resolution = media.videoResolution;
                for (let idxParts = 0; idxParts < media.Part.length; idxParts++) {  // Walk the parts
                    const part = media.Part[idxParts];
                    if (!part.accessible) { // Item can not be reached
                        continue;
                    }
                    item.key = part.key;
                    const arrKey = item.key.split('/');
                    item.id = `${prefix}${arrKey[3]}-${arrKey[4]}`;
                    // File Name
                    item.fileName = this.#getFileName(part.file, libPath)
                    if (!imagePath) { // Set path to images
                        imagePath = this.#getPath(item.fileName);
                        imagesDone = true;
                    }
                    for (let idxStream = 0; idxStream < part.Stream.length; idxStream++) {  // Walk the streams
                        let stream = part.Stream[idxStream];
                        switch (stream.streamType) {
                            case 1: // Media
                                const newItem = JSON.parse(JSON.stringify(item));
                                newItem.displayTitle = `${item.title} ${stream.extendedDisplayTitle} (${item.type})`;
                                item.displayTitle = newItem.displayTitle;
                                if (newItem.key) { // We found a key for the item, so it's okay to add
                                    result.push(newItem);
                                }
                                break;
                            case 3: // Subtitle
                                if (stream.hasOwnProperty('key')) { // We found an external subtitle
                                    const newItem = JSON.parse(JSON.stringify(item));
                                    newItem.type = stream.format;
                                    newItem.displayTitle = `${item.displayTitle} ${stream.displayTitle} (External ${newItem.type})`;
                                    newItem.key = stream.key;
                                    const arrKey = newItem.key.split('/');
                                    newItem.id = `${prefix}-${item.srvID}-${arrKey[3]}`;
                                    // File
                                    newItem.fileName = normalizePath(`${newItem.fileName.replace(/\.[^/.]+$/, "")}.${stream.languageTag}.${stream.format}`);
                                    result.push(newItem);
                                    break;
                                }
                        }
                    }
                }
            }
        }
        result.push.apply(result, this.#addPosters(images, imagePath, srvID));    // Add posters if we have any
        return result;
    }

//#endregion

//#region internal helpers

    async #getItems(response, type, libPath, srvAddress = null, srvID) {
        let result = [];
        let extras =[];
        let images = [];
        let path = null;    // Where to save extras and posters
        console.log("Ged getItems srvID, type, response, libPath, srvAddress", srvID, type, response, libPath, srvAddress)
        for (let idxMetadata = 0; idxMetadata < response.MediaContainer.Metadata.length; idxMetadata++) {   // Walk the metadata
            const metadata = response.MediaContainer.Metadata[idxMetadata];
            const item = new fileItem();
            console.log("Ged metadata", metadata)
            if (metadata.hasOwnProperty('Extras')) { // We found some extras
                if (metadata.Extras.hasOwnProperty('Metadata')) {
                    extras = extras.concat(metadata.Extras.Metadata);
                }
            }
            if (metadata.hasOwnProperty('Image')) { // We found some posters
                images = images.concat(metadata.Image);
            }
            item.title = metadata.title;
            item.type = metadata.type;
            item.summary = metadata.summary;
            item.srvID = srvID;
            for (let idxMedia = 0; idxMedia < metadata.Media.length; idxMedia++) {  // Walk the medias
                const media = metadata.Media[idxMedia];
                console.log("Ged media", media)
                if (media.hasOwnProperty('videoResolution')) {
                    item.resolution = media.videoResolution;
                    if (media.hasOwnProperty('Part')){
                        for (let idxParts = 0; idxParts < media.Part.length; idxParts++) {  // Walk the parts
                            const part = media.Part[idxParts];
                            if (!part.accessible) { // Item can not be reached
                                continue;
                            }
                            // filename
                            item.fileName = this.#getFileName(part.file, libPath)
                            if (!path) { // Set path for images and extras
                                path = this.#getPath(item.fileName);
                            }
                            if (part.hasOwnProperty('Stream')) {    // We got streams
                                for (let idxStream=0; idxStream < part.Stream.length; idxStream++) {
                                    const stream = part.Stream[idxStream];
                                    switch (stream.streamType) {
                                        case 1: // Media
                                            item.key = part.key;
                                            const arrKey = item.key.split('/');
                                            item.id = `${prefix}${srvID}-${arrKey[3]}-${arrKey[4]}`;
                                            const newItem = JSON.parse(JSON.stringify(item));
                                            newItem.displayTitle = `${item.title} ${stream.extendedDisplayTitle} (${item.type})`;
                                            item.displayTitle = newItem.displayTitle;
                                            if (newItem.key) { // We found a key for the item, so it's okay to add
                                                result.push(newItem);
                                            }
                                            break;
                                        case 3: // Subtitle
                                            if (stream.hasOwnProperty('key')) { // We found an external subtitle
                                                const newItem = JSON.parse(JSON.stringify(item));
                                                newItem.type = stream.format;
                                                newItem.displayTitle = `${item.displayTitle} ${stream.displayTitle} (External ${newItem.type})`;
                                                newItem.key = stream.key;
                                                newItem.languageTag = stream.languageTag;
                                                const arrKey = newItem.key.split('/');
                                                newItem.id = `${prefix}-${item.srvID}-${arrKey[3]}`;
                                                // File
                                                newItem.fileName = normalizePath(`${newItem.fileName.replace(/\.[^/.]+$/, "")}.${stream.languageTag}.${stream.format}`);
                                                result.push(newItem);
                                                break;
                                            }
                                    }
                                }
                            }
                        }
                    }
                }
                //result.push(item);
            }
            console.log("Ged path, extras, images, item", path, extras, images, item)
        }
        return result;
    }

    #getFileName(fileName, libPath) {    // Returns the fileName
        let result = null;
        for (let idx = 0; idx < libPath.length; idx++) {
            if (fileName.startsWith(libPath[idx]) && ((fileName[libPath[idx].length] == '/') || (fileName[libPath[idx].length] == '\\'))) {
                result = normalizePath(fileName.slice(libPath[idx].length + 1));
                break;
            }
        }
        return result;
    }

    #addPosters(images, imagePath, srvID, artist = false){ // Add posters
        let result = [];
        for (let idx=0; idx < images.length; idx++) {
            //const image = artist? images[idx] : images[0][idx];
            const image = images[idx];
            let item = new fileItem();
            item.srvID = srvID;
            item.key = image.url;
            const arrKeys = item.key.split('/');
            item.type = 'poster'
            if (image.type === 'coverPoster') {
                item.title = 'cover';
            } else {
                item.title = image.type;
            }
            if (artist){
                item.id = `${prefix}${arrKeys[3]}-${arrKeys[5]}-${item.title}-artist`;
                item.displayTitle = `${image.alt} - ${item.title} (${item.type}) (artist)`;
            } else {
                item.id = `${prefix}${arrKeys[3]}-${arrKeys[5]}-${item.title}`;
                item.displayTitle = `${image.alt} - ${item.title} (${item.type})`;
            }
            // Filename
            item.fileName = normalizePath(`${imagePath}/${item.title}.jpg`);
            result.push(item);
        }
        return result;
    }

    #getPath(fileName) {   // Get the image path from a filename
        const normFile = normalizePath(fileName);
        let dir = normFile.slice(0, normFile.lastIndexOf('/'))
        if (dir.endsWith('/')) {
            dir = dir.slice(0, dir.lastIndexOf('/'));
        }
        return dir;
    }

//#endregion
}
