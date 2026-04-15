const path = require('path');

class URLConfig {
    constructor() {
        this.baseURL = this.getBaseURL();
        this.apiURL = `${this.baseURL}/api`;
        this.uploadsURL = `${this.baseURL}/uploads`;
    }

    getBaseURL() {
        if (process.env.NODE_ENV === 'production') {
            if (process.env.RENDER_EXTERNAL_URL) return process.env.RENDER_EXTERNAL_URL;
            if (process.env.BACKEND_URL) return process.env.BACKEND_URL;
            return '';
        }
        const port = process.env.PORT || 3000;
        return `http://localhost:${port}`;
    }

    getFrontendURL() {
        return process.env.FRONTEND_URL || 
               (process.env.NODE_ENV === 'development' ? 'http://localhost:3001' : '');
    }

    getImageURL(imagePath) {
        if (!imagePath) return null;
        if (imagePath.startsWith('http')) return imagePath;
        if (imagePath.startsWith('/uploads/')) return `${this.baseURL}${imagePath}`;
        return `${this.uploadsURL}/${imagePath}`;
    }

    getAllURLs() {
        return {
            base: this.baseURL,
            api: this.apiURL,
            uploads: this.uploadsURL,
            frontend: this.getFrontendURL(),
            health: `${this.baseURL}/health`,
            endpoints: {
                auth: `${this.apiURL}/auth`,
                users: `${this.apiURL}/usuarios`,
                products: `${this.apiURL}/produtos`,
                addresses: `${this.apiURL}/enderecos`,
                orders: `${this.apiURL}/pedidos`,
                account: `${this.apiURL}/conta`
            }
        };
    }
}

const urlConfig = new URLConfig();

/**
 * Processa URLs de imagens em objetos, evitando recursão infinita.
 * @param {any} data - Dados a processar (pode ser objeto, array, ou documento Mongoose)
 * @param {string[]} imageFields - Campos que podem conter URLs de imagem
 * @param {Set} visited - Conjunto de objetos já visitados (para evitar loops)
 * @param {number} depth - Profundidade atual (limite para evitar recursão excessiva)
 * @returns {any}
 */
urlConfig.processImageURLs = (data, imageFields = ['images', 'image', 'photo', 'avatar', 'logo'], visited = new Set(), depth = 0) => {
    // Limite de profundidade para evitar recursão infinita
    if (depth > 20) return data;
    
    if (!data) return data;
    
    // Se for documento Mongoose, converte para objeto simples
    if (data && typeof data.toObject === 'function') {
        data = data.toObject();
    }
    
    // Evita processar o mesmo objeto duas vezes (circular references)
    if (typeof data === 'object' && data !== null) {
        if (visited.has(data)) return data;
        visited.add(data);
    }
    
    if (Array.isArray(data)) {
        return data.map(item => urlConfig.processImageURLs(item, imageFields, visited, depth + 1));
    }
    
    if (typeof data === 'object' && data !== null) {
        const processed = {};
        for (const [key, value] of Object.entries(data)) {
            // Ignora campos internos do Mongoose que podem causar recursão
            if (key === '_id' || key === '__v' || key === '$__' || key === '$isNew') {
                processed[key] = value;
                continue;
            }
            
            if (imageFields.includes(key)) {
                if (Array.isArray(value)) {
                    processed[key] = value.map(img => {
                        if (typeof img === 'object' && img.url) {
                            return { ...img, url: urlConfig.getImageURL(img.url) };
                        }
                        return urlConfig.getImageURL(img);
                    });
                } else if (typeof value === 'string') {
                    processed[key] = urlConfig.getImageURL(value);
                } else {
                    processed[key] = value;
                }
            } else {
                processed[key] = urlConfig.processImageURLs(value, imageFields, visited, depth + 1);
            }
        }
        return processed;
    }
    
    return data;
};

module.exports = urlConfig;