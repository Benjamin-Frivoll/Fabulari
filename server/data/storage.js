const fs = require('fs').promises;
const path = require('path');

const DATA_DIR = path.join(__dirname);

async function readData(filename) {
    const filepath = path.join(DATA_DIR, filename);

    try {
        const raw = await fs.readFile(filepath, 'utf-8');

        if(!raw.trim()) {
            return [];
        }

        return JSON.parse(raw);
    } catch(err) {
        if(err.code === 'ENOENT') {
            //file does not exist yet
            return [];
        }
        
        throw err;
    }
}

async function writeData(filename, data) {
    const filepath = path.join(DATA_DIR, filename);
    await fs.writeFile(filepath, JSON.stringify(data, null, 2), 'utf-8');
}

module.exports = { readData, writeData };