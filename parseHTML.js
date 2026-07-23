const fs = require('fs');

const REGEX_STYLE_BLOCK = /<style[^>]*>([\s\S]*?)<\/style>/i;
const REGEX_CSS_CLASS = /\.([a-zA-Z0-9_-]+)\s*\{([^}]*)\}/g;
const REGEX_CSS_PROP = /([a-zA-Z0-9-]+)\s*:\s*([^;]+);?/g;
const REGEX_IMG_TAG = /<img\b[^>]*>/gi;
const REGEX_IMG_W_ATTR = /width=["']?(\d+)["']?/i;
const REGEX_IMG_H_ATTR = /height=["']?(\d+)["']?/i;
const REGEX_IMG_STYLE = /style=["']([^"']+)["']/i;
const REGEX_IMG_STYLE_W = /width\s*:\s*(\d+)/i;
const REGEX_IMG_STYLE_H = /height\s*:\s*(\d+)/i;
const REGEX_STRIP_TAGS = /<[^>]+>/g;
const REGEX_P_CLASS = /class=["']([^"']+)["']/i;
const REGEX_P_PID = /data-pid=["'](\d+)["']/i;
const REGEX_TR = /<tr\b[^>]*>[\s\S]*?<\/tr>/gi;
const REGEX_TD = /<td\b[^>]*>[\s\S]*?<\/td>/gi;
const REGEX_P_IN_TD = /<p\b[^>]*>[\s\S]*?<\/p>/gi;
const REGEX_MAIN_OBJECTS = /<(p|table)\b[^>]*>[\s\S]*?<\/\1>/gi;

function parseHTML(path) {
    if (!path || typeof path !== 'string')
        throw new Error("Wrong filepath");

    const html = fs.readFileSync(path, 'utf-8');
    const result = { styles: {}, objects: [] };

    const styleBlockMatch = html.match(REGEX_STYLE_BLOCK);
    if (styleBlockMatch) {
        const cssContent = styleBlockMatch[1];
        REGEX_CSS_CLASS.lastIndex = 0;
        let classMatch;

        while ((classMatch = REGEX_CSS_CLASS.exec(cssContent)) !== null) {
            const className = classMatch[1];
            const propsStr = classMatch[2];
            result.styles[className] = {};

            REGEX_CSS_PROP.lastIndex = 0;
            let propMatch;
            while ((propMatch = REGEX_CSS_PROP.exec(propsStr)) !== null) {
                result.styles[className][propMatch[1].trim()] = propMatch[2].trim();
            }
        }
    }

    function getCleanText(htmlContent) {
        let text = htmlContent;
        text = text.replace(REGEX_IMG_TAG, (imgTag) => {
            let w = 'auto', h = 'auto';
            const wAttr = imgTag.match(REGEX_IMG_W_ATTR);
            const hAttr = imgTag.match(REGEX_IMG_H_ATTR);
            if (wAttr) w = wAttr[1];
            if (hAttr) h = hAttr[1];
            const styleAttr = imgTag.match(REGEX_IMG_STYLE);
            if (styleAttr) {
                const wStyle = styleAttr[1].match(REGEX_IMG_STYLE_W);
                const hStyle = styleAttr[1].match(REGEX_IMG_STYLE_H);
                if (wStyle) w = wStyle[1];
                if (hStyle) h = hStyle[1];
            }
            return `[img ${w}x${h}]`;
        });
        text = text.replace(REGEX_STRIP_TAGS, '');
        return text.trim();
    }

    function parseParagraph(pHtml) {
        const classMatch = pHtml.match(REGEX_P_CLASS);
        const pidMatch = pHtml.match(REGEX_P_PID);
        return {
            type: "p",
            source: pHtml,
            text: getCleanText(pHtml),
            class: classMatch ? classMatch[1] : undefined,
            pid: pidMatch ? parseInt(pidMatch[1], 10) : undefined
        };
    }

    function parseTable(tableHtml) {
        const rows = [];
        let firstPid = undefined;
        let lastPid = undefined;

        REGEX_TR.lastIndex = 0;
        let trMatch;
        while ((trMatch = REGEX_TR.exec(tableHtml)) !== null) {
            const trHtml = trMatch[0];
            const cells = [];

            REGEX_TD.lastIndex = 0;
            let tdMatch;
            while ((tdMatch = REGEX_TD.exec(trHtml)) !== null) {
                const tdHtml = tdMatch[0];
                const paragraphs = [];

                REGEX_P_IN_TD.lastIndex = 0;
                let pMatch;
                while ((pMatch = REGEX_P_IN_TD.exec(tdHtml)) !== null) {
                    const p = parseParagraph(pMatch[0]);
                    paragraphs.push(p);

                    if (p.pid !== undefined) {
                        if (firstPid === undefined) firstPid = p.pid;
                        lastPid = p.pid;
                    }
                }
                cells.push({ type: "td", paragraphs: paragraphs });
            }
            rows.push({ type: "tr", cells: cells });
        }

        return {
            type: "table",
            source: tableHtml,
            rows: rows,
            firstPid: firstPid,
            lastPid: lastPid
        };
    }

    REGEX_MAIN_OBJECTS.lastIndex = 0;
    let objMatch;
    while ((objMatch = REGEX_MAIN_OBJECTS.exec(html)) !== null) {
        const tagName = objMatch[1].toLowerCase();
        const fullMatch = objMatch[0];
        if (tagName === 'p') {
            result.objects.push(parseParagraph(fullMatch));
        } else if (tagName === 'table') {
            result.objects.push(parseTable(fullMatch));
        }
    }

    return result;
}
