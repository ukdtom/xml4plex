/*********************************************
 * This file contains classes for the frontend contents scripts
 *********************************************/

"use strict";

const prefix = 'ss_elem_';  // Id prefix, that matches the listbox
const additionalParam = 'excludeElements=Producer,Role,Writer,Rating,Director,Image,Guid,UltraBlurColors,Genre,Country,CommonSenseMedia&excludeFields=viewCount,identifier,mediaTagPrefix,librarySectionUUID,grandparentSlug,mediaTagVersion,librarySectionKey,librarySectionTitle,parentRatingKey,grandparentRatingKey,parentGuid,grandparentGuid,grandparentKey,parentKey,titleSort,contentRating,audienceRating,grandparentArt,lastViewedAt,year,duration,originallyAvailableAt,addedAt,updatedAt,audienceRatingImage,hasVoiceActivity,videoProfile,videoFrameRate,container,audioCodec,audioChannels,aspectRatio,height,width,bitrate,id,size,codec,default,bitDepth,chromaLocation,chromaSubsampling,codedHeight,codedWidth,colorPrimaries,colorRange,colorSpace,colorTrc,frameRate,level,profile,refFrames,canNormalizeLoudness,channels,audioChannelLayout,samplingRate,canAutoSync,slug,studio,primaryExtraKey,contentRatingAge,originalTitle&includeExtras=1';
const normalizePath = path => path.replace(/[\\/]+/g, '/'); // Normalize a filename with path
const filePath = file => file.slice(0, file.lastIndexOf('/'));  // Returns a filepath to a file
let fileName = null;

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
        this.videoCodec = null;
    }

    async add(response, libPath, type, srvAddress, srvID) {    // public function
        let result = [];
        switch (type) {
            case 'movie':
                result = await this.#getItems(response, type, libPath, srvAddress, srvID);
                break;
            case 'episode':
                result = await this.#getItems(response, type, libPath, srvAddress, srvID);
                break;
            case 'show':
                result = await this.#getItems(response, type, libPath, srvAddress, srvID);
                break;
            case 'season':
                result = await this.#getItems(response, type, libPath, srvAddress, srvID);
                break;
            case 'album':
                //console.log("Ged 1 addItem", await this.#getItems(response, type, libPath, srvAddress, srvID));
                result = await this.#getItems(response, type, libPath, srvAddress, srvID);
                //result = await this.#addAlbum(response, libPath, srvAddress);

                break;
            default:
        }
        result = this.#makeArrayUnique(result);
        console.log("Ged 3-3 end result", JSON.parse(JSON.stringify(result)))
        return result;
    }

//#region internal functions


    async #addAlbum(response, libPath, srvAddress) {   // Add an album
        const options = await browser.runtime.sendMessage({ event: 'getOptions', prefs: null });
        const lyrics = options? options.lyrics : false;
        let result = [];
        let trackUrls = []; // Placeholder for real track urls
        let images = [];
        let imagesArtist = [];
        let imagePathArtist = null;
        let artistDone = false;
        let imagePath = null;
        let jsonArtist = {};
        const srvID = getIDFromURL(document.URL);
        for (let idxMetadata=0; idxMetadata < response.MediaContainer.Metadata.length; idxMetadata++) {
            const key = response.MediaContainer.Metadata[idxMetadata].key;
            const url = `${srvAddress}${key}?${additionalParam}`;
            const tracks = await fetchUrl(url, srvID);
            if (!artistDone) {  // Need to get artist posters
                let poster = {};
                poster.alt = tracks.MediaContainer.grandparentTitle;
                poster.type = 'coverPoster';
                poster.url = tracks.MediaContainer.grandparentThumb;
                imagesArtist.push(JSON.parse(JSON.stringify(poster)));  // Add cover thumb
                poster.type = 'background';
                poster.url = tracks.MediaContainer.art;
                imagesArtist.push(JSON.parse(JSON.stringify(poster)));  // Add background thumb
            }
            if (response.MediaContainer.Metadata[idxMetadata].hasOwnProperty('Image')) {
                images = images.concat(response.MediaContainer.Metadata[idxMetadata].Image);
            }
            for (let idxTrack=0; idxTrack < tracks.MediaContainer.Metadata.length; idxTrack++) {    // Walk the tracks
                const track = tracks.MediaContainer.Metadata[idxTrack];
                let item = new fileItem();
                item.title = track.title;
                item.type = track.type;
                item.summary = track.summary;
                item.srvID = srvID;
                item.albumTitle = track.parentTitle;
                item.artist = track.grandparentTitle;
                item.displayTitle = `${item.artist} - ${item.albumTitle} - ${item.title} (${item.type})`;
                item.trackNo = track.index;
                for (let idxMedia=0; idxMedia < track.Media.length; idxMedia++) {
                    const media = track.Media[idxMedia];
                    for (let idxPart=0; idxPart < media.Part.length; idxPart++) {
                        const part = media.Part[idxPart];
                        item.key = part.key;
                        const arrKey = item.key.split('/');
                        item.id = `${prefix}-${arrKey[3]}-${arrKey[4]}`;
                        // File
                        item.fileName = this.#getFileName(part.file, libPath);
                        result.push(item);
                        if (!imagePath) { // Set path to images
                            imagePath = this.#getPath(item.fileName);
                            if (!artistDone) {  // Add path for artist posters
                                imagePathArtist = imagePath.slice(0, imagePath.lastIndexOf('/'));
                                artistDone = true;
                            }
                        }
                    }
                }
                if (lyrics) {   // Lyrics selected, so we sadly needs to get the real track as well
                    trackUrls.push( `${srvAddress}${track.key}?${additionalParam}`);
                }
            }
        }
        if (trackUrls.length > 0) {
            for (let idx=0; idx < trackUrls.length; idx++) { // Get the real track info
                const track = await fetchUrl(trackUrls[idx], srvID);
                for (let idxMetadata=0; idxMetadata < track.MediaContainer.Metadata.length; idxMetadata++) {
                    const metadata = track.MediaContainer.Metadata[idxMetadata];
                    for (let idxMedia=0; idxMedia < metadata.Media.length; idxMedia++) {
                        const media = metadata.Media[idxMedia];
                        for (let idxPart=0; idxPart < media.Part.length; idxPart++) {
                            const part = media.Part[idxPart];
                            for (let idxStream=0; idxStream < part.Stream.length; idxStream++) {
                                const stream = part.Stream[idxStream];
                                if (stream.streamType === 4 && stream.provider === 'com.plexapp.agents.localmedia') {  // We found local Lyrics
                                    const item = new fileItem();
                                    item.srvID = srvID;
                                    item.albumTitle = metadata.parentTitle;
                                    item.title = metadata.title;
                                    item.artist = metadata.grandparentTitle;
                                    item.key = stream.key;
                                    item.type = 'lyrics';
                                    item.displayTitle = `${item.artist} - ${item.albumTitle} - ${item.title} - ${stream.extendedDisplayTitle} (${item.type})`;
                                    const arrKey = item.key.split('/');
                                    item.id = `${prefix}-${srvID}-${arrKey[3]}`
                                    // fileName
                                    const fileName = this.#getFileName(part.file, libPath);
                                    const lastDot = fileName.lastIndexOf('.');
                                    item.fileName = normalizePath(`${fileName.slice(0, lastDot)}.${stream.format}`);
                                    result.push(item);
                                }
                            }
                        }
                    }
                }

            }

        }
        result.push.apply(result, this.#addPosters(images, imagePath, srvID));    // Add posters if we have any
        result.push.apply(result, this.#addPosters(imagesArtist, imagePathArtist, srvID, true));    // Add artist posters if we have any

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

//#endregion

//#region internal helpers

    async #getItems(response, type, libPath, srvAddress = null, srvID) {
        let result = [];
        let extras =[];
        let images = [];
        let path = null;    // Where to save extras and posters
        let title = null;   // Store title so we can use that for extras
        let lastPath = null;
        let themes = [];
        console.log("Ged getItems srvID, type, response, libPath, srvAddress", srvID, type, response, libPath, srvAddress)
        for (let idxMetadata = 0; idxMetadata < response.MediaContainer.Metadata.length; idxMetadata++) {   // Walk the metadata
            const metadata = response.MediaContainer.Metadata[idxMetadata];
            const item = new fileItem();
            console.log("Ged metadata", metadata)
            if (metadata.hasOwnProperty('Location')) {
                for (let idxLoc=0; idxLoc < metadata.Location.length; idxLoc++) {
                    const location = metadata.Location[idxLoc];
                    if (!path) { // Set path for images and extras
                        path = this.#getFileName(location.path, libPath);
                    }
                }
            }
            if (metadata.hasOwnProperty('Extras')) { // We found some extras
                if (metadata.Extras.hasOwnProperty('Metadata')) {
                    extras = extras.concat(metadata.Extras.Metadata);
                }
            }
            if (metadata.hasOwnProperty('Image')) { // We found some posters
                images = images.concat(metadata.Image);
            }
            item.title = metadata.title;
            title = item.title;
            item.type = metadata.type;
            item.summary = metadata.summary;
            item.srvID = srvID;
            switch (item.type) {
                case 'episode':
                    item.se = `S${(metadata.parentIndex).toString().padStart(2, "0")}E${(metadata.index).toString().padStart(2, "0")}`;
                    item.showTitle = metadata.grandparentTitle;
                    // We need the season poster
                    const seasonPoster = {};
                    seasonPoster['alt'] = 'season';
                    seasonPoster['type'] = 'seasonPoster';
                    seasonPoster['url'] = metadata.parentThumb;
                    images.push(seasonPoster);
                    const theme = {};
                    theme['type'] = 'theme';
                    theme['alt'] = `${item.showTitle} (theme)`;
                    theme['url'] = metadata.grandparentTheme;
                    themes.push(theme);
                case 'track':
                    item.albumTitle = metadata.parentTitle;
                    item.artist = metadata.grandparentTitle;
                    item.trackNo = metadata.index;
                    item.key = metadata.key;
                    item.displayTitle = `${item.artist} - ${item.albumTitle} - ${item.title} (${item.type})`;
                    const img = {};
                    img['alt'] = 'album';
                    img['type'] = 'coverPoster';
                    img['url'] = metadata.thumb;
                    images.push(img);
                    console.log("Ged 11 img, metadata", img, metadata)
                    result.push(item);
                case 'movie':
                    for (let idxMedia = 0; idxMedia < metadata.Media.length; idxMedia++) {  // Walk the medias
                        const media = metadata.Media[idxMedia];
                        console.log("Ged media", media)
                        if (media.hasOwnProperty('videoResolution')) {
                            item.resolution = media.videoResolution;
                            item.videoCodec = media.videoCodec;
                        }
                        if (media.hasOwnProperty('Part')){
                            for (let idxParts = 0; idxParts < media.Part.length; idxParts++) {  // Walk the parts
                                const part = media.Part[idxParts];
                                if (!part.accessible) { // Item can not be reached
                                    continue;
                                }
                                // filename
                                item.fileName = this.#getFileName(part.file, libPath);
                                fileName = item.fileName;
                                item.id = `${prefix}${await this.#hashString(item.fileName)}`;
                                if (!path) { // Set path for images and extras
                                    path = this.#getPath(item.fileName);
                                }
                                if (!lastPath) {
                                    lastPath = path;
                                }
                                if (part.hasOwnProperty('Stream')) {    // We got streams
                                    let title = null;
                                    for (let idxStream=0; idxStream < part.Stream.length; idxStream++) {
                                        const stream = part.Stream[idxStream];
                                        switch (stream.streamType) {
                                            case 1: // Media
                                                item.key = part.key;
                                                //item.id = `${prefix}${await this.#hashString(item.fileName)}`;
                                                const newItem = JSON.parse(JSON.stringify(item));
                                                if (newItem.se) {   // We have an episode
                                                    title = `${newItem.showTitle} ${stream.extendedDisplayTitle} -${newItem.se}-`;
                                                } else {    // We have a movie
                                                    title = `${item.title} ${stream.extendedDisplayTitle}`;
                                                }
                                                newItem.displayTitle = `${title} (${item.type})`;
                                                if (newItem.key) { // We found a key for the item, so it's okay to add
                                                    result.push(newItem);
                                                }
                                                break;
                                            case 3: // Subtitle
                                                if (stream.hasOwnProperty('key')) { // We found an external subtitle
                                                    const newItem = JSON.parse(JSON.stringify(item));
                                                    newItem.type = 'subtitle';
                                                    newItem.displayTitle = `${title} ${stream.displayTitle} (subtitle)`
                                                    newItem.key = stream.key;
                                                    newItem.languageTag = stream.languageTag;
                                                    // File
                                                    newItem.fileName = normalizePath(`${newItem.fileName.replace(/\.[^/.]+$/, "")}.${stream.languageTag}.${stream.format}`);
                                                    newItem.id = `${prefix}${await this.#hashString(newItem.fileName)}`;
                                                    result.push(newItem);
                                                    break;
                                                }
                                                break;
                                            case 4: // Lyrics
                                                if (stream.provider === 'com.plexapp.agents.lyricfind') {   // We found an external lyric
                                                    const newLyric = JSON.parse(JSON.stringify(item));
                                                    newLyric.type = 'lyric';
                                                    newLyric.key = stream.key;
                                                    newLyric.fileName = `${await this.#getFileNameWithoutExt(newLyric.fileName)}.${stream.format}`;
                                                    newLyric.displayTitle = `${newLyric.artist} - ${newLyric.albumTitle} - ${newLyric.title} - ${stream.extendedDisplayTitle} (${newLyric.type})`;
                                                    newLyric.id = `${prefix}${await this.#hashString(newLyric.fileName)}`;
                                                    result.push(newLyric);
                                                }
                                            break;
                                        }
                                    }
                                }
                            }
                        }
                    }
                    break;
                case 'season':
                    for (let idxMetadata=0; idxMetadata < response.MediaContainer.Metadata.length; idxMetadata++) {
                        const seasonMetadata = response.MediaContainer.Metadata[idxMetadata];
                        const url = `${srvAddress}${seasonMetadata.key}?${additionalParam.replace('Producer,Role,Writer', 'Media,Producer,Role,Writer')}`;
                        const children = await fetchUrl(url, srvID);
                        for (let idxChildren=0; idxChildren < children.MediaContainer.Metadata.length; idxChildren++) {
                            const child = children.MediaContainer.Metadata[idxChildren];
                            const childUrl = `${srvAddress}${child.key}?checkFiles=1&${additionalParam}`;
                            const episode = await fetchUrl(childUrl, srvID);
                            const seasonEpisode = await this.#getItems(episode, 'episode', libPath, srvAddress, srvID);
                            result = result.concat(seasonEpisode);
                        }
                    }
                    break;
                case 'show':
                    for (let idxMetadata=0; idxMetadata < response.MediaContainer.Metadata.length; idxMetadata++) {
                        const show = response.MediaContainer.Metadata[idxMetadata];
                        const url = `${srvAddress}${show.key}?checkFiles=1&${additionalParam.replace('Producer,Role,Writer', 'Media,Producer,Role,Writer')}`;
                        const showSeasons = await fetchUrl(url, srvID);
                        for (let idxSeason=0; idxSeason < showSeasons.MediaContainer.Metadata.length; idxSeason++) {
                            const showSeason = showSeasons.MediaContainer.Metadata[idxSeason];
                            // Now grap the episodes for the season
                            const urlEpisodes = `${srvAddress}${showSeason.key}?checkFiles=1&${additionalParam.replace('Producer,Role,Writer', 'Media,Producer,Role,Writer')}`;
                            const episodes = await fetchUrl(urlEpisodes, srvID);
                            // Now get metadata for each episode
                            for (let idxEpisode=0; idxEpisode < episodes.MediaContainer.Metadata.length; idxEpisode++) {
                                const urlEpisode = `${srvAddress}${episodes.MediaContainer.Metadata[idxEpisode].key}?checkFiles=1&${additionalParam}`;
                                const episode = await fetchUrl(urlEpisode, srvID);
                                result = result.concat(await this.#getItems(episode, 'episode', libPath, srvAddress, srvID));
                            }
                        }
                    }
                    break;
                case 'album':
                    for (let idxMetadata=0; idxMetadata < response.MediaContainer.Metadata.length; idxMetadata++) {
                        const metadata = response.MediaContainer.Metadata[idxMetadata];
                        const childUrl = `${srvAddress}${metadata.key}?${additionalParam}`;
                        console.log("Ged 13-3 tracksUrl", childUrl)
                        const tracks = await fetchUrl(childUrl, srvID);
                        console.log("Ged 13-5 tracks", tracks)
                        for (let idxTrack=0; idxTrack < tracks.MediaContainer.Metadata.length; idxTrack++) {
                            const trackAlbum = tracks.MediaContainer.Metadata[idxTrack];
                            const trackURL = `${srvAddress}${trackAlbum.key}?checkFiles=1&${additionalParam}`;
                            const trackResp = await fetchUrl(trackURL, srvID);
                            console.log("Ged 13-7 track", trackResp)
                            const track = await this.#getItems(trackResp, 'track', libPath, srvAddress, srvID);
                            console.log("Ged 97 path, length, tracks", path, track.length, track)
                            result = result.concat(track);
                            if (!path) {
                                if (track.length > 0) {
                                    console.log("Ged 97-3 fileName", track[0].fileName)
                                    path = this.#getRootFolder(track[0].fileName);
                                }
                            }
                        }
                    }
                    break;
                case 'trackold':
                    console.log("Ged 29 track response, type, libPath, srvAddress, srvID", response, type, libPath, srvAddress, srvID)
                default:
                    console.log("Ged 22 type, response", item.type, response)
            }
            if (extras.length > 0) {
                result = result.concat(await this.#addExtras(extras, libPath, title, srvID));
            }
            console.log("Ged 88 images, path, srvID, type, item", images, path, srvID, type, item)
            console.log("Ged 88-2 lastPath", lastPath)
            const imgTypes = ['movie', 'episode', 'album', 'track'];
            if (images.length > 0 && imgTypes.includes(type)) {
                if (type === 'episode') {
                    type = metadata.parentTitle;
                }
                result = result.concat(await this.#addPosters4(images, path, item));
            }
            if (themes.length > 0) {
                result = result.concat(await this.#addTheme(themes, path, item));
            }
        }
        return result;
    }

    async #addTheme(themes, path, itemSrc) {    // Add a theme song
        let result = [];
        const themeSongs = this.#makeArrayUnique(themes);
        for (let idx=0; idx < themeSongs.length; idx++) {
            const item = new fileItem();
            const theme = themeSongs[idx];
            item.srvID = itemSrc.srvID;
            item.key = theme.url;
            item.type = 'theme';
            item.title = `${itemSrc.showTitle} (theme song)`;
            item.displayTitle = item.title;
            item.fileName = `${await this.#getRootFolder(itemSrc.fileName)}/theme.mp3`;
            item.id = `${prefix}${await this.#hashString(item.fileName)}`;
            result.push(item);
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
            // Filename
            item.fileName = normalizePath(`${imagePath}/${item.title}.jpg`);
            if (image.type === 'coverPoster') {
                item.title = 'cover';
            } else {
                item.title = image.type;
            }
            if (artist){
                item.id = `${prefix}${arrKeys[3]}-${arrKeys[5]}-${item.title}-artist`;
                //item.displayTitle = `${image.alt} - ${item.title} (${item.type}) (artist)`;
                item.displayTitle = `${item.title} (${item.type}) (artist)`;
            } else {
                item.id = `${prefix}${arrKeys[3]}-${arrKeys[5]}-${item.title}`;
                //item.displayTitle = `${image.alt} - ${item.title} (${item.type})`;
                item.displayTitle = `Ged-${item.title}-Ged2- (${item.type})`;
            }
            result.push(item);
        }
        return result;
    }

    async #addPosters4(images, path, itemSrc) {
        console.log("Ged 17-3 path", path)
        if (!path) {   // No path found
            return [];
        }
        console.log("Ged 98-3 images", images)
        console.log("Ged 98-3-2 imagePath", path)
        console.log("Ged 98-3-5 item", itemSrc)
        let result = [];
        const isMovie = (itemSrc.type === 'movie');
        for (let idxImage=0; idxImage < images.length; idxImage++) {
            let item = new fileItem();
            const image = images[idxImage];
            item.srvID = itemSrc.srvID;
            item.key = image.url;
            switch (image.type) {
                case 'snapshot':
                    item.fileName = `${await this.#getFileNameWithoutExt(itemSrc.fileName)}.jpg`
                    item.title = `Poster "${itemSrc.showTitle}" -${itemSrc.se}- (episode)`;
                    break;
                case 'coverPoster':
                    //item.fileName = `${await this.#getRootFolder(itemSrc.fileName)}/poster.jpg`;
                    //item.title = isMovie ? `Poster "${itemSrc.title}" (movie)` : `Poster "${itemSrc.showTitle}" (show)`;
                    switch (itemSrc.type) {
                        case 'track':
                            item.title = `Poster - ${itemSrc.title} - (album)`;
                            item.fileName = `${this.#getPath(itemSrc.fileName)}/poster.jpg`;
                            break;
                        case 'album':
                            item.title = `Poster - ${itemSrc.title} - (artist)`;
                            item.fileName = `${path}/poster.jpg`;
                            break;
                    }
                    break;
                case 'background':
                    //item.fileName = `${await this.#getRootFolder(itemSrc.fileName)}/background.jpg`
                    //item.title = isMovie ? `Poster Background "${itemSrc.title}" (movie)` : `Poster Background "${itemSrc.showTitle}" (show)`;
                    switch (itemSrc.type) {
                        case 'track':
                            item.title = `Poster Background - ${itemSrc.title} - (album)`;
                            item.fileName = `${this.#getPath(itemSrc.fileName)}/background.jpg`;
                            break;
                        case 'album':
                            item.title = `Poster Background - ${itemSrc.title} - (artist)`;
                            item.fileName = `${path}/background.jpg`;
                            break;

                    }
                    break;
                case 'clearLogo':
                    item.fileName = `${await this.#getRootFolder(itemSrc.fileName)}/clearLogo.jpg`
                    item.title = isMovie ? `Poster ClearLogo "${itemSrc.title}" (movie)` : `Poster ClearLogo "${itemSrc.showTitle}" (show)`;
                    break;
                case 'backgroundSquare':
                    item.fileName = `${await this.#getRootFolder(itemSrc.fileName)}/backgroundSquare.jpg`
                    item.title = isMovie ? `Poster BackgroundSquareLogo "${itemSrc.title}" (movie)` : `Poster BackgroundSquareLogo "${itemSrc.showTitle}" (show)`;
                    break;
                case 'seasonPoster':
                    item.fileName = `${await this.#getPath(itemSrc.fileName)}/season.jpg`
                    item.title = `Poster "${itemSrc.showTitle}" (season ${itemSrc.se.slice(0,3)})`;
                    break;
                default:
                    console.error(`******* UNKNOWN IMAGE TYPE: ${image.type} ***********`);
                    continue;
            }
            item.id = `${prefix}${await this.#hashString(item.fileName)}`;
            item.displayTitle = item.title;
            item.type = 'Poster'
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

    #getFileNameWithoutExt(fileName) {
        const lastDot = fileName.lastIndexOf('.');
        return fileName.slice(0, lastDot);
    }

    async #addExtras(extras, libPath, title, srvID) {
        let result = [];
        for (let idxExtra=0; idxExtra < extras.length; idxExtra++) {
            const extra = extras[idxExtra];
            if (extra.guid.startsWith('file:')) {   // We got a local extra
                const item = new fileItem();
                item.type = 'Extra';
                item.title = extra.title;
                if (extra.hasOwnProperty('Media')) {
                    for (let idxMedia=0; idxMedia < extra.Media.length; idxMedia++) {
                        const media = extra.Media[idxMedia];
                        item.resolution = media.videoResolution;
                        if (media.hasOwnProperty('Part')) {
                            for (let idxPart=0; idxPart < media.Part.length; idxPart++) {
                                const part = media.Part[idxPart];
                                item.key = part.key;
                                item.fileName = this.#getFileName(part.file, libPath);
                                item.displayTitle = `${title} - ${item.title} (Extra)`;
                                const arrKey = part.key.split('/');
                                item.id = `${prefix}${srvID}-${arrKey[3]}`;
                                item.srvID = srvID;
                                result.push(item);
                            }
                        }
                    }
                }
            }
        }
        return result;
    }

    #makeArrayUnique(arrResult) {   // Remove duplicates from result, and sort it
        const ids = [];
        const results = [];
        for (let idx= 0; idx < arrResult.length; idx++){
            const result = arrResult[idx];
            if (!ids.includes(result['id'])) {  // Only add item to queue if not already there
                results.push(JSON.parse(JSON.stringify(result)));
                ids.push(result['id']);
            }
        }
        results.sort((a, b) => a.displayTitle.localeCompare(b.displayTitle));  // Sort result by title
        return results;
    }

    async #hashString(inputString) {    // Hash a string
        const encoder = new TextEncoder();
        const data = encoder.encode(inputString);

        const hashBuffer = await crypto.subtle.digest(
            "SHA-256",
            data
        );

        const hashArray = Array.from(
            new Uint8Array(hashBuffer)
        );

        return hashArray
            .map(byte =>
                byte.toString(16).padStart(2, "0")
            )
            .join("");
    }

    #getRootFolder(fileName) {
        const idx = fileName.indexOf('/');
        return fileName.slice(0, idx);
    }
}

//#endregion
