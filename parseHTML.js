const fs = require('fs');


function parseHTML(path) {
    if (!path || typeof path !== 'string')
        throw new Error("Wrong filepath");

    const html = fs.readFileSync(path, 'utf-8');
    const result = { styles: {}, objects: [] };

    const styleBlockMatch = html.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
    if (styleBlockMatch) {
        const cssContent = styleBlockMatch[1];
        const classRegex =/\.([a-zA-Z0-9_-]+)\s*\{([^}]*)\}/g;
        let classMatch;

        while ((classMatch = classRegex.exec(cssContent)) !== null) {
            const className = classMatch[1];
            const propsStr = classMatch[2];
            result.styles[className] = {};
            
            const propRegex = /([a-zA-Z0-9-]+)\s*:\s*([^;]+);?/g;
            let propMatch;
            while ((propMatch = propRegex.exec(propsStr)) !== null) {
                result.styles[className][propMatch[1].trim()] = propMatch[2].trim();
            }
        }
    }

    function getCleanText(htmlContent) {
        let text = htmlContent;
        text = text.replace(/<img\b[^>]*>/gi, (imgTag) => {
            let w = 'auto', h = 'auto';
            const wAttr = imgTag.match(/width=["']?(\d+)["']?/i);
            const hAttr = imgTag.match(/height=["']?(\d+)["']?/i);
            if (wAttr) w = wAttr[1];
            if (hAttr) h = hAttr[1];
            const styleAttr = imgTag.match(/style=["']([^"']+)["']/i);
            if (styleAttr) {
                const wStyle = styleAttr[1].match(/width\s*:\s*(\d+)/i);
                const hStyle = styleAttr[1].match(/height\s*:\s*(\d+)/i);
                if (wStyle) w = wStyle[1];
                if (hStyle) h = hStyle[1];
            }
            return `[img ${w}x${h}]`;
        });
        text = text.replace(/<[^>]+>/g, '');
        return text.trim();
    }

    function parseParagraph(pHtml) {
        const classMatch = pHtml.match(/class=["']([^"']+)["']/i);
        const pidMatch = pHtml.match(/data-pid=["'](\d+)["']/i);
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
        const trRegex = /<tr\b[^>]*>[\s\S]*?<\/tr>/gi;
        let trMatch;
        while ((trMatch = trRegex.exec(tableHtml)) !== null) {
            const trHtml = trMatch[0];
            const cells = [];
            const tdRegex = /<td\b[^>]*>[\s\S]*?<\/td>/gi;
            let tdMatch;
            while ((tdMatch = tdRegex.exec(trHtml)) !== null) {
                const tdHtml = tdMatch[0];
                const paragraphs = [];
                const pInTdRegex = /<p\b[^>]*>[\s\S]*?<\/p>/gi;
                let pMatch;
                while ((pMatch = pInTdRegex.exec(tdHtml)) !== null) {
                    paragraphs.push(parseParagraph(pMatch[0]));
                }
                cells.push({ type: "td", paragraphs: paragraphs });
            }
            rows.push({ type: "tr", cells: cells });
        }
        const pidRegex = /data-pid=["'](\d+)["']/gi;
        let pids = [];
        let pidMatch;
        while ((pidMatch = pidRegex.exec(tableHtml)) !== null) {
            pids.push(parseInt(pidMatch[1], 10));
        }
        return {
            type: "table",
            source: tableHtml,
            rows: rows,
            firstPid: pids.length > 0 ? pids[0] : undefined,
            lastPid: pids.length > 0 ? pids[pids.length - 1] : undefined
        };
    }

    const objectRegex = /<(p|table)\b[^>]*>[\s\S]*?<\/\1>/gi;
    let objMatch;
    while ((objMatch = objectRegex.exec(html)) !== null) {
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

console.log(parseHTML("doc.html"));