export class CommandBuffer {
    constructor(maxSize = 8) {
        this.maxSize = maxSize;
        this.items = [];
    }

    register(action, time) {
        const last = this.items.at(-1);

        if (last && last.action === action) {
            last.time = time;
            return;
        }

        this.items.push({ action, time });

        if (this.items.length > this.maxSize) {
            this.items.shift();
        }
    }

    recentActions(time, windowMs) {
        return this.items
            .filter(item => time - item.time <= windowMs)
            .map(item => item.action);
    }

    hasSequence(sequence, time, windowMs) {
        const actions = this.recentActions(time, windowMs);

        for (let i = 0; i <= actions.length - sequence.length; i++) {
            const current = actions.slice(i, i + sequence.length);

            if (current.every((value, index) => value === sequence[index])) {
                return true;
            }
        }

        return false;
    }

    clear() {
        this.items.length = 0;
    }
}
