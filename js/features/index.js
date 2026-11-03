function buildUrls(rawUrl) {
            const cleanPath = getCleanPath(rawUrl);

            // 1. Fully encoded path for Android/Phone VLC
            const phoneEncodedPath = cleanPath.split('/').map((part, index) => {
                if (index === 0) return part;
                return encodeURIComponent(part);
            }).join('/');

            // 2. PC VLC URL: Double-encode fragment characters like '#' (%23 -> %2523)
            // so Windows URI protocol handlers don't strip the rest of the file path!
            const pcEncodedPath = cleanPath.split('/').map((part, index) => {
                if (index === 0) return part;
                return encodeURIComponent(part).replace(/%23/g, '%2523');
            }).join('/');

            return {
                browser: "http://" + cleanPath,
                pcVlc: "vlc://http://" + pcEncodedPath,
                phoneVlc: "http://" + phoneEncodedPath
            };
        }