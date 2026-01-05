const BASE62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

class Base62Encoder {
    static encode(num, maxLength = 8) {
        if (num === 0) return '0';
        let encoded = '';
        while (num > 0) {
            encoded = BASE62[num % 62] + encoded;
            num = Math.floor(num / 62);
        }
        return encoded.length > maxLength ? encoded.substring(0, maxLength) : encoded;
    }

    static decode(str) {
        let decoded = 0;
        for (let i = 0; i < str.length; i++) {
            decoded = decoded * 62 + BASE62.indexOf(str[i]);
        }
        return decoded;
    }

    static generateShortId(length = 8) {
        const timestamp = Date.now();
        const random = Math.floor(Math.random() * 1000);
        const combined = timestamp + random;
        return this.encode(combined, length);
    }

    static generateFriendlyId(length = 8) {
        const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
        let result = '';
        for (let i = 0; i < length; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    }
}

module.exports = Base62Encoder;