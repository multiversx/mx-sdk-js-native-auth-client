import axios from "axios";
import MockAdapter, { RequestHandler } from "axios-mock-adapter";
import { NativeAuthClient } from '../src';

describe("Native Auth", () => {
  let mock: MockAdapter;
  const ADDRESS = 'erd1qnk2vmuqywfqtdnkmauvpm8ls0xh00k8xeupuaf6cm6cd4rx89qqz0ppgl';
  const SIGNATURE = '906e79d54e69e688680abee54ec0c49ce2561eb5abfd01865b31cb3ed738272c7cfc4fc8cc1c3590dd5757e622639b01a510945d7f7c9d1ceda20a50a817080d';
  const BLOCK_HASH = 'ab459013b27fdc6fe98eed567bd0c1754e0628a4cc16883bf0170a29da37ad46';
  const TTL = 86400;
  const ORIGIN = 'https://api.multiversx.com';
  const TOKEN = `aHR0cHM6Ly9hcGkubXVsdGl2ZXJzeC5jb20.${BLOCK_HASH}.${TTL}.e30`;
  const ACCESS_TOKEN = 'ZXJkMXFuazJ2bXVxeXdmcXRkbmttYXV2cG04bHMweGgwMGs4eGV1cHVhZjZjbTZjZDRyeDg5cXF6MHBwZ2w.YUhSMGNITTZMeTloY0drdWJYVnNkR2wyWlhKemVDNWpiMjAuYWI0NTkwMTNiMjdmZGM2ZmU5OGVlZDU2N2JkMGMxNzU0ZTA2MjhhNGNjMTY4ODNiZjAxNzBhMjlkYTM3YWQ0Ni44NjQwMC5lMzA.906e79d54e69e688680abee54ec0c49ce2561eb5abfd01865b31cb3ed738272c7cfc4fc8cc1c3590dd5757e622639b01a510945d7f7c9d1ceda20a50a817080d';

  const INVALID_HASH_ERROR = 'Validation failed for block hash \'hash\'. Length should be 64.';
  const onLatestBlockHashGet = function (mock: MockAdapter): RequestHandler {
    return mock.onGet(`https://api.multiversx.com/blocks/latest?ttl=${TTL}&fields=hash`);
  };

  beforeAll(() => {
    mock = new MockAdapter(axios);
  });

  afterEach(() => {
    mock.reset();
  });

  describe("Client", () => {
    it("Latest block should return signable token", async () => {
      const client = new NativeAuthClient({
        origin: ORIGIN,
      });

      onLatestBlockHashGet(mock).reply(200, [{ hash: BLOCK_HASH }]);

      const token = await client.initialize();

      expect(token).toStrictEqual(TOKEN);
    });

    it("Internal server error", async () => {
      const client = new NativeAuthClient();

      onLatestBlockHashGet(mock).reply(500);

      await expect(client.initialize()).rejects.toThrow();
    });

    it("/blocks/latest throws error should fallback to /blocks?size=1", async () => {
      const client = new NativeAuthClient({
        origin: ORIGIN,
      });

      onLatestBlockHashGet(mock).reply(400, [{
        statusCode: 400,
        message: INVALID_HASH_ERROR,
        error: 'Bad Request',
      }]);

      mock.onGet(`https://api.multiversx.com/blocks?size=1&fields=hash`).reply(200, [{ hash: BLOCK_HASH }]);
      const token = await client.initialize();

      expect(token).toStrictEqual(TOKEN);
    });

    it('Generate Access token', () => {
      const client = new NativeAuthClient();

      const accessToken = client.getToken(
        ADDRESS,
        TOKEN,
        SIGNATURE,
      );

      expect(accessToken).toStrictEqual(ACCESS_TOKEN);
    });
  });
});

describe("Native Auth with gateway", () => {
  let mock: MockAdapter;
  const ADDRESS = 'erd1qnk2vmuqywfqtdnkmauvpm8ls0xh00k8xeupuaf6cm6cd4rx89qqz0ppgl';
  const SIGNATURE = '906e79d54e69e688680abee54ec0c49ce2561eb5abfd01865b31cb3ed738272c7cfc4fc8cc1c3590dd5757e622639b01a510945d7f7c9d1ceda20a50a817080d';
  const BLOCK_HASH = 'ab459013b27fdc6fe98eed567bd0c1754e0628a4cc16883bf0170a29da37ad46';
  const TTL = 86400;
  const ORIGIN = 'https://api.multiversx.com';
  const TOKEN = `aHR0cHM6Ly9hcGkubXVsdGl2ZXJzeC5jb20.${BLOCK_HASH}.${TTL}.e30`;
  const ACCESS_TOKEN = 'ZXJkMXFuazJ2bXVxeXdmcXRkbmttYXV2cG04bHMweGgwMGs4eGV1cHVhZjZjbTZjZDRyeDg5cXF6MHBwZ2w.YUhSMGNITTZMeTloY0drdWJYVnNkR2wyWlhKemVDNWpiMjAuYWI0NTkwMTNiMjdmZGM2ZmU5OGVlZDU2N2JkMGMxNzU0ZTA2MjhhNGNjMTY4ODNiZjAxNzBhMjlkYTM3YWQ0Ni44NjQwMC5lMzA.906e79d54e69e688680abee54ec0c49ce2561eb5abfd01865b31cb3ed738272c7cfc4fc8cc1c3590dd5757e622639b01a510945d7f7c9d1ceda20a50a817080d';
  const LATEST_ROUND = 115656;
  const METASHARD = 4294967295;
  const GATEWAY = 'https://gateway.multiversx.com';

  const onBlocksByRound = function (mock: MockAdapter): RequestHandler {
    return mock.onGet(`${GATEWAY}/blocks/by-round/${LATEST_ROUND}`);
  };

  //https://testnet-gateway.multiversx.com/network/status/4294967295
  const onNetworkStatus = function (mock: MockAdapter): RequestHandler {
    return mock.onGet(`${GATEWAY}/network/status/${METASHARD}`);
  };

  beforeAll(() => {
    mock = new MockAdapter(axios);
  });

  afterEach(() => {
    mock.reset();
  });

  describe("Client", () => {
    it("Latest block should return signable token", async () => {
      const client = new NativeAuthClient({
        origin: ORIGIN,
        gatewayUrl: GATEWAY,
        blockHashShard: METASHARD,
      });

      onNetworkStatus(mock).reply(200, { data: { status: { erd_current_round: LATEST_ROUND } } });
      onBlocksByRound(mock).reply(200, { data: { blocks: [{ shard: METASHARD, hash: BLOCK_HASH }] } });

      const token = await client.initialize();

      expect(token).toStrictEqual(TOKEN);
    });

    it("Internal server error", async () => {
      const client = new NativeAuthClient({
        gatewayUrl: GATEWAY,
        blockHashShard: METASHARD,
      });

      onNetworkStatus(mock).reply(500);

      await expect(client.initialize()).rejects.toThrow();
    });

    it("Internal server error", async () => {
      const client = new NativeAuthClient({
        gatewayUrl: GATEWAY,
        blockHashShard: METASHARD,
      });

      onNetworkStatus(mock).reply(200, [{ data: { status: { erd_current_round: LATEST_ROUND } } }]);
      onBlocksByRound(mock).reply(500);

      await expect(client.initialize()).rejects.toThrow();
    });

    it('Generate Access token', () => {
      const client = new NativeAuthClient({
        gatewayUrl: GATEWAY,
        blockHashShard: METASHARD,
      });

      const accessToken = client.getToken(
        ADDRESS,
        TOKEN,
        SIGNATURE,
      );

      expect(accessToken).toStrictEqual(ACCESS_TOKEN);
    });
  });
});

describe("Native Auth input validation", () => {
  let mock: MockAdapter;
  const BLOCK_HASH = 'ab459013b27fdc6fe98eed567bd0c1754e0628a4cc16883bf0170a29da37ad46';
  const MALICIOUS_HASH = `${BLOCK_HASH}.31536000`;
  const API = 'https://api.multiversx.com';
  const GATEWAY = 'https://gateway.multiversx.com';
  const LATEST_ROUND = 115656;

  beforeAll(() => {
    mock = new MockAdapter(axios);
  });

  afterEach(() => {
    mock.reset();
  });

  it("Invalid hash from /blocks/latest falls back to /blocks", async () => {
    const client = new NativeAuthClient({ origin: API });

    mock.onGet(`${API}/blocks/latest?ttl=86400&fields=hash`).reply(200, [{ hash: MALICIOUS_HASH }]);
    mock.onGet(`${API}/blocks?size=1&fields=hash`).reply(200, [{ hash: BLOCK_HASH }]);

    const token = await client.initialize();

    expect(token.split('.')[1]).toStrictEqual(BLOCK_HASH);
  });

  it("Invalid hash from both API endpoints is rejected", async () => {
    const client = new NativeAuthClient({ origin: API });

    mock.onGet(`${API}/blocks/latest?ttl=86400&fields=hash`).reply(200, [{ hash: MALICIOUS_HASH }]);
    mock.onGet(`${API}/blocks?size=1&fields=hash`).reply(200, [{ hash: MALICIOUS_HASH }]);

    await expect(client.initialize()).rejects.toThrow('Invalid block hash');
  });

  it("Gateway works with shard 0", async () => {
    const client = new NativeAuthClient({ origin: API, gatewayUrl: GATEWAY, blockHashShard: 0 });

    mock.onGet(`${GATEWAY}/network/status/0`).reply(200, { data: { status: { erd_current_round: LATEST_ROUND } } });
    mock.onGet(`${GATEWAY}/blocks/by-round/${LATEST_ROUND}`).reply(200, { data: { blocks: [{ shard: 0, hash: BLOCK_HASH }] } });

    const token = await client.initialize();

    expect(token.split('.')[1]).toStrictEqual(BLOCK_HASH);
  });

  it("Gateway rejects when no block exists for the shard", async () => {
    const client = new NativeAuthClient({ origin: API, gatewayUrl: GATEWAY, blockHashShard: 1 });

    mock.onGet(`${GATEWAY}/network/status/1`).reply(200, { data: { status: { erd_current_round: LATEST_ROUND } } });
    mock.onGet(`${GATEWAY}/blocks/by-round/${LATEST_ROUND}`).reply(200, { data: { blocks: [{ shard: 0, hash: BLOCK_HASH }] } });

    await expect(client.initialize()).rejects.toThrow('No block found for shard 1');
  });

  it("Gateway rejects an invalid hash", async () => {
    const client = new NativeAuthClient({ origin: API, gatewayUrl: GATEWAY, blockHashShard: 1 });

    mock.onGet(`${GATEWAY}/network/status/1`).reply(200, { data: { status: { erd_current_round: LATEST_ROUND } } });
    mock.onGet(`${GATEWAY}/blocks/by-round/${LATEST_ROUND}`).reply(200, { data: { blocks: [{ shard: 1, hash: MALICIOUS_HASH }] } });

    await expect(client.initialize()).rejects.toThrow('Invalid block hash');
  });

  it.each([0, -1, 1.5, NaN])("Rejects expirySeconds = %p", async (expirySeconds) => {
    const client = new NativeAuthClient({ origin: API, expirySeconds });

    await expect(client.initialize()).rejects.toThrow('Invalid expirySeconds');
  });

  describe("extraRequestHeaders", () => {
    const HEADERS = { Authorization: 'Bearer secret' };

    it("Are sent over https", async () => {
      const client = new NativeAuthClient({ origin: API, extraRequestHeaders: HEADERS });

      mock.onGet(`${API}/blocks/latest?ttl=86400&fields=hash`).reply(200, [{ hash: BLOCK_HASH }]);

      await client.initialize();

      expect(mock.history.get[0].headers?.Authorization).toStrictEqual('Bearer secret');
    });

    it("Are refused over http", async () => {
      const client = new NativeAuthClient({ origin: API, apiUrl: 'http://api.example.com', extraRequestHeaders: HEADERS });

      await expect(client.initialize()).rejects.toThrow('insecure connection');
      expect(mock.history.get).toHaveLength(0);
    });

    it("Are refused over http for the gateway", async () => {
      const client = new NativeAuthClient({ origin: API, gatewayUrl: 'http://gateway.example.com', blockHashShard: 0, extraRequestHeaders: HEADERS });

      await expect(client.initialize()).rejects.toThrow('insecure connection');
      expect(mock.history.get).toHaveLength(0);
    });

    it("Are allowed over http on localhost", async () => {
      const client = new NativeAuthClient({ origin: API, apiUrl: 'http://localhost:3001', extraRequestHeaders: HEADERS });

      mock.onGet('http://localhost:3001/blocks/latest?ttl=86400&fields=hash').reply(200, [{ hash: BLOCK_HASH }]);

      await expect(client.initialize()).resolves.toContain(BLOCK_HASH);
    });

    it("http without extraRequestHeaders still works", async () => {
      const client = new NativeAuthClient({ origin: API, apiUrl: 'http://api.example.com' });

      mock.onGet('http://api.example.com/blocks/latest?ttl=86400&fields=hash').reply(200, [{ hash: BLOCK_HASH }]);

      await expect(client.initialize()).resolves.toContain(BLOCK_HASH);
    });
  });
});
