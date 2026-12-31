// Without anything else, for the generated code needs it.
/** What goes wrong in MindooDB. */
export class MindooError extends Error {
    constructor(message, about) {
        super(message);
        this.name = 'MindooError';
        this.kind = about.kind;
        // Whoever prints an error sees only what there is.
        if (about.retryAfter !== undefined)
            this.retryAfter = about.retryAfter;
        if (about.attemptsLeft !== undefined)
            this.attemptsLeft = about.attemptsLeft;
        if (about.isLocked)
            this.isLocked = true;
    }
    kind;
}
