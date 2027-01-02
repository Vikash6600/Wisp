const root = 'https://www.googleapis.com/drive/v3/files';
const delta = /^deltas\/[a-f0-9-]+\/\d{13}-[a-f0-9-]+\.wtd$/i;
export class Drive {
	private files = new Map<string, string>();
	private token: () => Promise<string>;
	constructor(token: () => Promise<string>) {
		this.token = token;
	}

	private async request(url: string, init: RequestInit = {}) {
		const token = await this.token();
		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), 30000);
		try {
			const response = await fetch(url, {
				...init,
				signal: controller.signal,
				headers: { ...init.headers, Authorization: 'Bearer ' + token },
			});
			if (!response.ok)
				throw Error(
					'Google Drive returned ' + response.status + '. Check your connection and Drive permission.',
				);
			return response;
		} finally {
			clearTimeout(timeout);
		}
	}

	async refresh() {
		this.files.clear();
		const versions: string[] = [];
		let page = '';
		do {
			const query =
				'?spaces=appDataFolder&q=trashed%3Dfalse&pageSize=1000&fields=nextPageToken,files(id,name,version)' +
				(page ? '&pageToken=' + encodeURIComponent(page) : '');
			const data = await (await this.request(root + query)).json();
			for (const file of data.files ?? []) {
				if (file.name === 'snapshots/latest.wtd' || delta.test(file.name)) {
					if (this.files.has(file.name))
						throw Error('Duplicate Wisp files in Drive. Check the desktop planner before syncing.');
					this.files.set(file.name, file.id);
					versions.push(JSON.stringify([file.name, file.id, file.version]));
				}
			}
			page = data.nextPageToken;
		} while (page);
		return { paths: Array.from(this.files.keys()), revision: JSON.stringify(versions.sort()) };
	}

	async read(path: string) {
		const id = this.files.get(path);
		return id ? (await this.request(root + '/' + encodeURIComponent(id) + '?alt=media')).text() : null;
	}

	async append(path: string, body: string) {
		if (!delta.test(path) || this.files.has(path)) throw Error('Invalid Drive delta');
		const boundary = 'wisp_' + path.split('/').pop()!.replace('.wtd', '');
		const metadata = JSON.stringify({ name: path, parents: ['appDataFolder'] });
		const multipart = [
			'--' + boundary,
			'Content-Type: application/json; charset=UTF-8',
			'',
			metadata,
			'--' + boundary,
			'Content-Type: application/octet-stream',
			'',
			body,
			'--' + boundary + '--',
			'',
		].join('\r\n');
		const response = await this.request(
			'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
			{
				method: 'POST',
				headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
				body: multipart,
			},
		);
		this.files.set(path, (await response.json()).id);
	}
}
