import axios from "axios";
import { NativeAuthClientConfig } from "./entities/native.auth.client.config";

const BLOCK_HASH_REGEX = /^[0-9a-f]{64}$/i;
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

export class NativeAuthClient {
  private readonly config: NativeAuthClientConfig;

  constructor(config?: Partial<NativeAuthClientConfig>) {
    this.config = Object.assign(new NativeAuthClientConfig(), config);
  }

  getToken(address: string, token: string, signature: string): string {
    const encodedAddress = this.encodeValue(address);
    const encodedToken = this.encodeValue(token);

    const accessToken = `${encodedAddress}.${encodedToken}.${signature}`;
    return accessToken;
  }

  async initialize(extraInfo: any = {}): Promise<string> {
    const { expirySeconds } = this.config;
    if (!Number.isInteger(expirySeconds) || expirySeconds <= 0) {
      throw new Error(
        `Invalid expirySeconds '${expirySeconds}'. It must be a positive integer.`,
      );
    }

    const blockHash = await this.getCurrentBlockHash();
    const encodedExtraInfo = this.encodeValue(JSON.stringify(extraInfo));
    const origin = this.encodeValue(this.config.origin);

    return `${origin}.${blockHash}.${this.config.expirySeconds}.${encodedExtraInfo}`;
  }

  async getCurrentBlockHash(): Promise<string> {
    if (this.config.gatewayUrl) {
      return await this.getCurrentBlockHashWithGateway();
    }
    return await this.getCurrentBlockHashWithApi();
  }

  private async getCurrentBlockHashWithGateway(): Promise<string> {
    const round = await this.getCurrentRound();
    const url = `${this.config.gatewayUrl}/blocks/by-round/${round}`;
    const response = await this.get(url);
    const blocks = response.data.data.blocks;
    const block = blocks?.find(
      (block: { shard: number }) => block.shard === this.config.blockHashShard,
    );
    if (!block) {
      throw new Error(
        `No block found for shard ${this.config.blockHashShard} in round ${round}`,
      );
    }
    return this.validateBlockHash(block.hash);
  }

  private async getCurrentRound(): Promise<number> {
    if (!this.config.gatewayUrl) {
      throw new Error("Gateway URL not set");
    }
    if (this.config.blockHashShard === undefined) {
      throw new Error("Blockhash shard not set");
    }

    const url = `${this.config.gatewayUrl}/network/status/${this.config.blockHashShard}`;
    const response = await this.get(url);
    const status = response.data.data.status;
    return status.erd_current_round;
  }

  private async getCurrentBlockHashWithApi(): Promise<string> {
    try {
      const url = `${this.config.apiUrl}/blocks/latest?ttl=${this.config.expirySeconds}&fields=hash`;
      const response = await this.get(url);
      const hash = response.data?.[0]?.hash;
      if (this.isValidBlockHash(hash)) {
        return hash;
      }
    } catch {
      // Fall back to /blocks below.
    }
    return this.getCurrentBlockHashWithApiFallback();
  }

  private async getCurrentBlockHashWithApiFallback(): Promise<string> {
    let url = `${this.config.apiUrl}/blocks?size=1&fields=hash`;
    if (this.config.blockHashShard !== undefined) {
      url += `&shard=${this.config.blockHashShard}`;
    }

    const response = await this.get(url);
    return this.validateBlockHash(response.data?.[0]?.hash);
  }

  private isValidBlockHash(hash: unknown): hash is string {
    return typeof hash === "string" && BLOCK_HASH_REGEX.test(hash);
  }

  private validateBlockHash(hash: unknown): string {
    if (!this.isValidBlockHash(hash)) {
      throw new Error(`Invalid block hash received: '${String(hash)}'`);
    }
    return hash;
  }

  encodeValue(str: string) {
    return this.escape(Buffer.from(str, "utf8").toString("base64"));
  }

  private escape(str: string) {
    return str.replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  }

  private async get(url: string): Promise<any> {
    const headers = this.config.extraRequestHeaders;
    if (headers && Object.keys(headers).length > 0 && !this.isSecureUrl(url)) {
      throw new Error(
        `Refusing to send extraRequestHeaders to '${url}' over an insecure connection. Use an https:// URL.`,
      );
    }
    return await axios.get(url, { headers });
  }

  private isSecureUrl(url: string): boolean {
    try {
      const base =
        typeof window !== "undefined" ? window.location?.href : undefined;
      const { protocol, hostname } = new URL(url, base);
      return protocol === "https:" || LOCAL_HOSTS.includes(hostname);
    } catch {
      return false;
    }
  }
}
