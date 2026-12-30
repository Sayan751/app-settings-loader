const fs = require('fs');
const path = require('path');
const { validate } = require('schema-utils');
const { sealedMerge } = require("./sealedMerge");

const loaderName = 'app-settings-loader';
const schema = { env: 'string' };
const defaultOptions = { env: "development" };

function parseFileContent(content, filePath) {
    try {
        return JSON.parse(content);
    } catch (e) {
        throw new Error(`Unable to parse the file ${filePath}; ${loaderName} can only be used to load and transform well-formed json files.`);
    }
}

/**
 * Loads the environment-specific configuration.
 * @param {import('webpack').LoaderContext<unknown>} loaderContext
 * @param {string} envFile path to the environment-specific configuration file
 * @returns {Promise<object>} the configuration, which is empty if the file does not exist
 */
async function loadEnvConfig(loaderContext, envFile) {
    try {
        await fs.promises.access(envFile, fs.constants.R_OK);
    } catch (e) {
        return {};
    }

    loaderContext.addDependency(envFile);
    return parseFileContent(await fs.promises.readFile(envFile), envFile);
}


module.exports = async function (source) {
    const options = Object.assign(defaultOptions, this.getOptions());
    validate(schema, options, loaderName);    

    const ext = path.extname(this.resourcePath);
    const envFiles = [].concat(options.env)
        .map((env) => path.join(path.dirname(this.resourcePath), `${path.basename(this.resourcePath, ext)}.${env}${ext}`));

    let config = parseFileContent(source, this.resourcePath);
    for (const envFile of envFiles) {
        config = sealedMerge(config, await loadEnvConfig(this, envFile));
    }

    return JSON.stringify(config);
};